import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool } from "../src/db.js";
import { buildServer } from "../src/server.js";

const app = buildServer({ logger: false });

beforeEach(async () => {
  await pool.query("TRUNCATE sync_conflicts, pos_transactions, order_lines, orders, stock, scan_events, serial_events, serials, skus, locations RESTART IDENTITY CASCADE");
  await pool.query("INSERT INTO locations VALUES ('store-jkt','Jakarta','store','DKI Jakarta',-6.2,106.8)");
  await pool.query("INSERT INTO skus VALUES ('mgmi-balance','MGMI Balance',8)");
  await pool.query("INSERT INTO stock VALUES ('mgmi-balance','store-jkt',6,0,0)");
  await pool.query("INSERT INTO serials (code,level,sku_id,status,location_id,allocated_region) VALUES ('UNIT-1','unit','mgmi-balance','at_store','store-jkt','DKI Jakarta')");
});

afterAll(async () => app.close());

describe("serial verification anomaly detection", () => {
  it("returns an authentic first scan with a traceable lineage", async () => {
    const response = await app.inject({ method: "GET", url: "/verify/UNIT-1" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ verdict: "authentic", flagged: false, serial: { code: "UNIT-1" } });
    expect(response.json().lineage).toHaveLength(1);
    const trace = await app.inject({ method: "GET", url: "/serials/UNIT-1/trace" });
    expect(trace.statusCode).toBe(200);
    expect(trace.json().lineage[0].code).toBe("UNIT-1");
  });

  it("treats a second scan from the same place as previously verified, not suspicious", async () => {
    const url = "/verify/UNIT-1?lat=-6.2088&lng=106.8456&region=DKI%20Jakarta";
    await app.inject({ method: "GET", url });
    const second = await app.inject({ method: "GET", url });
    expect(second.json()).toMatchObject({ verdict: "previously_verified", flagged: false });
  });

  it("never calls a quarantined unit authentic", async () => {
    await pool.query("UPDATE serials SET status = 'quarantined' WHERE code = 'UNIT-1'");
    const response = await app.inject({ method: "GET", url: "/verify/UNIT-1" });
    expect(response.json()).toMatchObject({ verdict: "suspected", reason: "on_hold" });
  });

  it("moves a sold unit to verified on the first consumer scan", async () => {
    await pool.query("UPDATE serials SET status = 'sold' WHERE code = 'UNIT-1'");
    const response = await app.inject({ method: "GET", url: "/verify/UNIT-1" });
    expect(response.json().serial.status).toBe("verified");
    const events = await pool.query("SELECT from_status, to_status FROM serial_events WHERE code = 'UNIT-1'");
    expect(events.rows).toEqual([{ from_status: "sold", to_status: "verified" }]);
  });

  it("flags an implausible Jakarta-to-Medan scan in ten minutes", async () => {
    await pool.query(
      "INSERT INTO scan_events (code,kind,lat,lng,region,at) VALUES ('UNIT-1','verify',-6.2088,106.8456,'DKI Jakarta',now()-interval '10 minutes')",
    );
    const response = await app.inject({
      method: "GET",
      url: "/verify/UNIT-1?lat=3.5952&lng=98.6722&region=Sumatera%20Utara",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ verdict: "suspected", flagged: true, reason: "impossible_travel" });
    const flags = await pool.query("SELECT reason FROM scan_events WHERE code = 'UNIT-1' AND flagged = true");
    expect(flags.rows[0].reason).toBe("impossible_travel");
  });

  it("returns ATP, days of inventory, and a low-stock flag", async () => {
    await pool.query(
      "INSERT INTO pos_transactions (client_txn_id,store_id,serial_codes,sold_at,result) VALUES ('txn-demo','store-jkt',ARRAY['UNIT-1'],now(),'{}')",
    );
    const response = await app.inject({ method: "GET", url: "/command-center/stock" });
    expect(response.statusCode).toBe(200);
    expect(response.json().stock[0]).toMatchObject({ sku_id: "mgmi-balance", atp: 6, low_stock: true, sold_7d: 1 });
    expect(response.json().stock[0].days_of_inventory).toBe(42);
  });
});
