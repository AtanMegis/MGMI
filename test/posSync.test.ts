import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db.js";
import { buildServer } from "../src/server.js";

const app = buildServer({ logger: false });

beforeEach(async () => {
  await pool.query("TRUNCATE sync_conflicts, pos_transactions, order_lines, orders, stock, scan_events, serial_events, serials, skus, locations RESTART IDENTITY CASCADE");
  await pool.query("INSERT INTO locations VALUES ('store-jkt','Jakarta','store','DKI Jakarta',-6.2,106.8)");
  await pool.query("INSERT INTO skus VALUES ('mgmi-balance','MGMI Balance',8)");
  await pool.query("INSERT INTO stock VALUES ('mgmi-balance','store-jkt',10,0,0)");
  await pool.query("INSERT INTO serials (code,level,sku_id,status,location_id) VALUES ('UNIT-1','unit','mgmi-balance','at_store','store-jkt')");
});

afterAll(async () => app.close());

const transaction = {
  client_txn_id: "txn-001",
  store_id: "store-jkt",
  serial_codes: ["UNIT-1"],
  sold_at: "2026-12-13T09:00:00.000Z",
};

describe("POS offline sync", () => {
  it("replays a duplicate transaction without decrementing stock twice", async () => {
    const payload = { transactions: [transaction] };
    const first = await app.inject({ method: "POST", url: "/pos/sync", payload });
    const replay = await app.inject({ method: "POST", url: "/pos/sync", payload });
    expect(first.statusCode).toBe(200);
    expect(first.json().results[0].replayed).toBe(false);
    expect(replay.json().results[0].replayed).toBe(true);
    const stock = await pool.query("SELECT on_hand FROM stock WHERE sku_id = 'mgmi-balance'");
    expect(stock.rows[0].on_hand).toBe(9);
  });

  const order = (key: string, qty = 1) => app.inject({
    method: "POST",
    url: "/orders",
    headers: { "idempotency-key": key },
    payload: { channel: "web", location_id: "store-jkt", lines: [{ sku_id: "mgmi-balance", qty }] },
  });
  const sync = (...transactions: object[]) => app.inject({ method: "POST", url: "/pos/sync", payload: { transactions } });
  const stock = async () => (await pool.query("SELECT on_hand, reserved FROM stock WHERE sku_id = 'mgmi-balance'")).rows[0];
  const statusOf = async (id: string) => (await pool.query("SELECT status FROM orders WHERE id = $1", [id])).rows[0].status;

  it("keeps the offline sale of the last unit and reallocates the online order", async () => {
    await pool.query("UPDATE stock SET on_hand = 1 WHERE sku_id = 'mgmi-balance'");
    const online = await order("online-001");
    const synced = await sync({ ...transaction, client_txn_id: "txn-split" });
    expect(synced.statusCode).toBe(200);
    expect(await statusOf(online.json().id)).toBe("needs_reallocation");
    const conflict = await pool.query("SELECT resolution FROM sync_conflicts WHERE serial_code = 'UNIT-1'");
    expect(conflict.rows[0].resolution).toBe("offline_sale_wins_order_needs_reallocation");
    expect(await stock()).toEqual({ on_hand: 0, reserved: 0 });

    const cancelled = await app.inject({ method: "POST", url: "/orders/" + online.json().id + "/cancel" });
    expect(cancelled.statusCode).toBe(200);
    expect(await stock()).toEqual({ on_hand: 0, reserved: 0 });
  });

  it("leaves online orders alone while the store still has a free unit", async () => {
    const online = await order("online-002");
    await sync(transaction);
    expect(await statusOf(online.json().id)).toBe("reserved");
    expect((await pool.query("SELECT count(*)::int AS total FROM sync_conflicts")).rows[0].total).toBe(0);
    expect(await stock()).toEqual({ on_hand: 9, reserved: 1 });
  });

  it("takes the unit from the latest unpaid order, so earlier and paid orders keep theirs", async () => {
    await pool.query("UPDATE stock SET on_hand = 3 WHERE sku_id = 'mgmi-balance'");
    const earlier = await order("online-early");
    const latestUnpaid = await order("online-late");
    const paid = await order("online-paid");
    await app.inject({ method: "POST", url: "/orders/" + paid.json().id + "/pay" });
    await sync(transaction);
    expect(await statusOf(earlier.json().id)).toBe("reserved");
    expect(await statusOf(latestUnpaid.json().id)).toBe("needs_reallocation");
    expect(await statusOf(paid.json().id)).toBe("paid");
  });

  it("does not let one bad transaction block the rest of the batch", async () => {
    const synced = await sync({ ...transaction, client_txn_id: "txn-bad", serial_codes: ["NOPE"] }, transaction);
    expect(synced.statusCode).toBe(200);
    expect(synced.json().results.map((item: { result: { accepted: boolean } }) => item.result.accepted)).toEqual([false, true]);
    expect(await stock()).toEqual({ on_hand: 9, reserved: 0 });
    expect((await pool.query("SELECT client_txn_id FROM pos_transactions")).rows).toEqual([{ client_txn_id: "txn-001" }]);
  });
});
