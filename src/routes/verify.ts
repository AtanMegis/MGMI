import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { inTransaction, pool } from "../db.js";
import { travelSpeedKmh } from "../domain/fraud.js";
import { canTransition } from "../domain/serialStateMachine.js";

const codeParams = z.object({ code: z.string().trim().min(1).max(100) });
const verifyQuery = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  region: z.string().trim().max(80).optional(),
});

export async function verifyRoutes(app: FastifyInstance): Promise<void> {
  app.get("/serials/:code/trace", async (request, reply) => {
    const { code } = codeParams.parse(request.params);
    const lineage = await pool.query(
      "WITH RECURSIVE ancestry(code, parent_code, level, status, location_id, depth) AS (SELECT code, parent_code, level, status, location_id, 0 FROM serials WHERE code = $1 UNION ALL SELECT parent.code, parent.parent_code, parent.level, parent.status, parent.location_id, child.depth + 1 FROM serials parent JOIN ancestry child ON parent.code = child.parent_code) SELECT a.code, a.level, a.status, l.name AS location_name FROM ancestry a LEFT JOIN locations l ON l.id = a.location_id ORDER BY a.depth DESC",
      [code],
    );
    if (!lineage.rowCount) return reply.code(404).send({ error: "Kode serial tidak ditemukan." });
    const history = await pool.query(
      "SELECT from_status, to_status, actor, at FROM serial_events WHERE code = $1 ORDER BY at",
      [code],
    );
    return { lineage: lineage.rows, history: history.rows };
  });

  app.get("/verify/:code", async (request, reply) => {
    const { code } = codeParams.parse(request.params);
    const query = verifyQuery.parse(request.query);
    const serial = await pool.query(
      "SELECT s.code, s.level, s.status, s.allocated_region, k.name AS product FROM serials s JOIN skus k ON k.id = s.sku_id WHERE s.code = $1",
      [code],
    );
    if (!serial.rowCount) return reply.code(404).send({ error: "Kode serial tidak ditemukan." });
    const lineage = await pool.query(
      "WITH RECURSIVE ancestry(code, parent_code, level, status, location_id, depth) AS (SELECT code, parent_code, level, status, location_id, 0 FROM serials WHERE code = $1 UNION ALL SELECT parent.code, parent.parent_code, parent.level, parent.status, parent.location_id, child.depth + 1 FROM serials parent JOIN ancestry child ON parent.code = child.parent_code) SELECT a.code, a.level, a.status, l.name AS location_name FROM ancestry a LEFT JOIN locations l ON l.id = a.location_id ORDER BY a.depth DESC",
      [code],
    );

    const currentAt = new Date();
    const previous = await pool.query(
      "SELECT lat, lng, region, at FROM scan_events WHERE code = $1 AND kind = 'verify' ORDER BY at DESC LIMIT 1",
      [code],
    );
    const last = previous.rows[0] as { lat: number | null; lng: number | null; region: string | null; at: Date } | undefined;
    let reason: string | null = null;
    let speedKmh: number | null = null;
    const status = serial.rows[0].status as string;
    if (status === "quarantined" || status === "flagged") reason = "on_hold";
    else if (["produced", "in_warehouse", "in_transit"].includes(status)) reason = "not_released";
    if (last && query.lat !== undefined && query.lng !== undefined && last.lat !== null && last.lng !== null) {
      speedKmh = travelSpeedKmh(
        { lat: last.lat, lng: last.lng, at: new Date(last.at) },
        { lat: query.lat, lng: query.lng, at: currentAt },
      );
      if (!reason && speedKmh !== null && speedKmh > 900) reason = "impossible_travel";
    }
    const allocatedRegion = serial.rows[0].allocated_region as string | null;
    if (!reason && query.region && allocatedRegion && query.region.toLowerCase() !== allocatedRegion.toLowerCase()) {
      reason = "region_mismatch";
    }

    await pool.query(
      "INSERT INTO scan_events (code, kind, lat, lng, region, flagged, reason) VALUES ($1, 'verify', $2, $3, $4, $5, $6)",
      [code, query.lat ?? null, query.lng ?? null, query.region ?? null, Boolean(reason), reason],
    );
    // The first consumer scan of a sold unit completes its lifecycle.
    if (status === "sold") {
      await inTransaction(async (client) => {
        const changed = await client.query("UPDATE serials SET status = 'verified' WHERE code = $1 AND status = 'sold' RETURNING code", [code]);
        if (changed.rowCount) await client.query("INSERT INTO serial_events (code, from_status, to_status, actor) VALUES ($1, 'sold', 'verified', 'consumer-scan')", [code]);
      });
      serial.rows[0].status = "verified";
    }
    const events = await pool.query(
      "SELECT from_status, to_status, at FROM serial_events WHERE code = $1 ORDER BY at",
      [code],
    );
    return {
      verdict: reason ? "suspected" : last ? "previously_verified" : "authentic",
      flagged: Boolean(reason),
      reason,
      speedKmh: speedKmh === null ? null : Math.round(speedKmh),
      serial: serial.rows[0],
      lineage: lineage.rows,
      seenBefore: Boolean(last),
      history: events.rows,
    };
  });

  app.post("/claims", async (request, reply) => {
    const body = z.object({ code: z.string().trim().min(1), claim_code: z.string().trim().min(1) }).parse(request.body);
    const hash = createHash("sha256").update(body.claim_code).digest();
    const result = await inTransaction(async (client) => {
      const serial = await client.query(
        "SELECT claim_code_hash, claimed_at, status FROM serials WHERE code = $1 FOR UPDATE",
        [body.code],
      );
      if (!serial.rowCount) return { ok: false as const, error: "Kode serial tidak ditemukan.", statusCode: 404 };
      const stored = serial.rows[0].claim_code_hash as string | null;
      if (!stored || serial.rows[0].claimed_at) return { ok: false as const, error: "Klaim tidak tersedia atau sudah digunakan.", statusCode: 409 };
      const expected = Buffer.from(stored, "hex");
      if (expected.length !== hash.length || !timingSafeEqual(expected, hash)) {
        await client.query("INSERT INTO scan_events (code, kind, flagged, reason) VALUES ($1, 'claim', true, 'invalid_claim_code')", [body.code]);
        return { ok: false as const, error: "Kode klaim tidak valid.", statusCode: 400 };
      }
      // A valid code on an unsold unit means the pack was opened before sale.
      if (serial.rows[0].status !== "sold" && serial.rows[0].status !== "verified") {
        await client.query("INSERT INTO scan_events (code, kind, flagged, reason) VALUES ($1, 'claim', true, 'claim_before_sale')", [body.code]);
        return { ok: false as const, error: "Unit belum tercatat terjual. Kalau baru dibeli, coba lagi setelah kasir sinkron.", statusCode: 409 };
      }
      await client.query("UPDATE serials SET claimed_at = now() WHERE code = $1", [body.code]);
      await client.query("INSERT INTO scan_events (code, kind) VALUES ($1, 'claim')", [body.code]);
      return { ok: true as const, claimed: true, points: 100, message: "Poin berhasil ditambahkan." };
    });
    if (!result.ok) return reply.code(result.statusCode).send({ error: result.error });
    return reply.code(201).send(result);
  });

  app.post("/serials/:code/transition", async (request, reply) => {
    const { code } = codeParams.parse(request.params);
    const body = z.object({
      to: z.enum(["produced", "in_warehouse", "in_transit", "at_partner", "at_store", "sold", "verified", "quarantined", "flagged"]),
      actor: z.string().trim().min(1).max(100).default("operator"),
      location_id: z.string().trim().min(1).optional(),
    }).parse(request.body);
    const result = await inTransaction(async (client) => {
      if (body.location_id) {
        const location = await client.query("SELECT id FROM locations WHERE id = $1", [body.location_id]);
        if (!location.rowCount) return { ok: false as const, error: "Lokasi tidak ditemukan.", statusCode: 404 };
      }
      const tree = await client.query(
        "WITH RECURSIVE descendants(code, depth) AS (SELECT code, 0 FROM serials WHERE code = $1 UNION ALL SELECT s.code, d.depth + 1 FROM serials s JOIN descendants d ON s.parent_code = d.code) SELECT s.code, s.status, d.depth FROM serials s JOIN descendants d USING (code) ORDER BY d.depth, s.code FOR UPDATE OF s",
        [code],
      );
      if (!tree.rowCount) return { ok: false as const, error: "Kode serial tidak ditemukan.", statusCode: 404 };
      for (const row of tree.rows as Array<{ code: string; status: string; depth: number }>) {
        if (!canTransition(row.status, body.to)) {
          return { ok: false as const, error: "Transisi serial tidak valid.", statusCode: 409, detail: { code: row.code, from: row.status, to: body.to } };
        }
      }
      for (const row of tree.rows as Array<{ code: string; status: string; depth: number }>) {
        const changed = await client.query("UPDATE serials SET status = $2, location_id = COALESCE($4, location_id) WHERE code = $1 AND status = $3 RETURNING code", [row.code, body.to, row.status, body.location_id ?? null]);
        if (!changed.rowCount) throw new Error("Serial status changed during transition.");
        await client.query("INSERT INTO serial_events (code, from_status, to_status, actor) VALUES ($1, $2, $3, $4)", [row.code, row.status, body.to, body.actor]);
      }
      return { ok: true as const, changed: tree.rows.length, status: body.to, codes: tree.rows.map((row: { code: string }) => row.code) };
    });
    if (!result.ok) return reply.code(result.statusCode).send(result);
    return result;
  });
}
