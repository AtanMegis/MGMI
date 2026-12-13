import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db.js";
import { buildServer } from "../src/server.js";

const app = buildServer({ logger: false });

beforeEach(async () => {
  await pool.query("TRUNCATE sync_conflicts, pos_transactions, order_lines, orders, stock, scan_events, serial_events, serials, skus, locations RESTART IDENTITY CASCADE");
  await pool.query("INSERT INTO locations VALUES ('store-jkt','Jakarta','store','DKI Jakarta',-6.2,106.8)");
  await pool.query("INSERT INTO skus VALUES ('mgmi-balance','MGMI Balance',8)");
  await pool.query("INSERT INTO stock VALUES ('mgmi-balance','store-jkt',10,0,0)");
});

afterAll(async () => app.close());

describe("atomic stock reservation", () => {
  it("accepts exactly ten of fifty concurrent one-unit orders", async () => {
    const responses = await Promise.all(Array.from({ length: 50 }, (_, index) => app.inject({
      method: "POST",
      url: "/orders",
      headers: { "idempotency-key": "race-" + index },
      payload: { location_id: "store-jkt", channel: "web", lines: [{ sku_id: "mgmi-balance", qty: 1 }] },
    })));

    expect(responses.filter((response) => response.statusCode === 201)).toHaveLength(10);
    expect(responses.filter((response) => response.statusCode === 409)).toHaveLength(40);
    const { rows } = await pool.query("SELECT on_hand, reserved, quarantine, on_hand - reserved - quarantine AS atp FROM stock WHERE sku_id = 'mgmi-balance'");
    expect(rows[0]).toMatchObject({ on_hand: 10, reserved: 10, quarantine: 0, atp: 0 });
  });
});
