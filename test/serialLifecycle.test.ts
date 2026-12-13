import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db.js";
import { buildServer } from "../src/server.js";

const app = buildServer({ logger: false });

beforeEach(async () => {
  await pool.query("TRUNCATE sync_conflicts, pos_transactions, order_lines, orders, stock, scan_events, serial_events, serials, skus, locations RESTART IDENTITY CASCADE");
  await pool.query("INSERT INTO locations VALUES ('store-jkt','Jakarta','store','DKI Jakarta',-6.2,106.8)");
  await pool.query("INSERT INTO skus VALUES ('mgmi-balance','MGMI Balance',8)");
  await pool.query("INSERT INTO serials (code,level,sku_id,status,location_id) VALUES ('PLT-1','pallet','mgmi-balance','at_store','store-jkt')");
  await pool.query("INSERT INTO serials (code,level,parent_code,sku_id,status,location_id) VALUES ('CTN-1','carton','PLT-1','mgmi-balance','at_store','store-jkt'),('UNIT-1','unit','CTN-1','mgmi-balance','at_store','store-jkt')");
  await pool.query("UPDATE serials SET claim_code_hash = 'f99dc1240557eca96248e633c018950c5075cefffcd40d7f0111e963d834b3bf' WHERE code = 'UNIT-1'");
});

afterAll(async () => app.close());

describe("serial lifecycle", () => {
  it("cascades legal parent transitions and rejects an illegal transition", async () => {
    const sold = await app.inject({
      method: "POST",
      url: "/serials/PLT-1/transition",
      payload: { to: "sold", actor: "test" },
    });
    expect(sold.statusCode).toBe(200);
    expect(sold.json().changed).toBe(3);
    const statuses = await pool.query("SELECT code, status FROM serials ORDER BY code");
    expect(statuses.rows.every((row) => row.status === "sold")).toBe(true);

    const verified = await app.inject({ method: "POST", url: "/serials/PLT-1/transition", payload: { to: "verified" } });
    expect(verified.statusCode).toBe(200);
    const illegal = await app.inject({ method: "POST", url: "/serials/PLT-1/transition", payload: { to: "in_warehouse" } });
    expect(illegal.statusCode).toBe(409);
    const count = await pool.query("SELECT count(*)::int AS total FROM serial_events WHERE to_status = 'in_warehouse'");
    expect(count.rows[0].total).toBe(0);
  });

  it("awards the hidden claim code only after the unit is sold, and only once", async () => {
    const payload = { code: "UNIT-1", claim_code: "MGMI-CLAIM-001" };
    const onShelf = await app.inject({ method: "POST", url: "/claims", payload });
    expect(onShelf.statusCode).toBe(409);
    const flag = await pool.query("SELECT reason FROM scan_events WHERE code = 'UNIT-1' AND flagged");
    expect(flag.rows).toEqual([{ reason: "claim_before_sale" }]);

    await app.inject({ method: "POST", url: "/serials/UNIT-1/transition", payload: { to: "sold" } });
    const first = await app.inject({ method: "POST", url: "/claims", payload });
    const replay = await app.inject({ method: "POST", url: "/claims", payload });
    expect(first.statusCode).toBe(201);
    expect(first.json().claimed).toBe(true);
    expect(replay.statusCode).toBe(409);
  });
});
