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

  it("keeps a completed offline sale and reallocates a conflicting online order", async () => {
    const order = await app.inject({
      method: "POST",
      url: "/orders",
      headers: { "idempotency-key": "online-001" },
      payload: { channel: "web", location_id: "store-jkt", lines: [{ sku_id: "mgmi-balance", qty: 1 }] },
    });
    const synced = await app.inject({ method: "POST", url: "/pos/sync", payload: { transactions: [{ ...transaction, client_txn_id: "txn-split" }] } });
    expect(order.statusCode).toBe(201);
    expect(synced.statusCode).toBe(200);
    const status = await pool.query("SELECT status FROM orders WHERE id = $1", [order.json().id]);
    const conflict = await pool.query("SELECT resolution FROM sync_conflicts WHERE serial_code = 'UNIT-1'");
    expect(status.rows[0].status).toBe("needs_reallocation");
    expect(conflict.rows[0].resolution).toBe("offline_sale_wins_order_needs_reallocation");
    const stock = await pool.query("SELECT on_hand, reserved FROM stock WHERE sku_id = 'mgmi-balance'");
    expect(stock.rows[0]).toEqual({ on_hand: 9, reserved: 0 });
  });
});
