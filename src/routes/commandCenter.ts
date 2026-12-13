import type { FastifyInstance } from "fastify";
import { pool } from "../db.js";

export async function commandCenterRoutes(app: FastifyInstance): Promise<void> {
  app.get("/command-center/stock", async () => {
    const [stock, anomalies, conflicts] = await Promise.all([
      pool.query(
        "WITH sales AS (SELECT s.sku_id, p.store_id AS location_id, count(*)::int AS units FROM pos_transactions p CROSS JOIN LATERAL unnest(p.serial_codes) AS sold(code) JOIN serials s ON s.code = sold.code WHERE p.sold_at >= now() - interval '7 days' GROUP BY s.sku_id, p.store_id) SELECT st.sku_id, k.name AS sku_name, st.location_id, l.name AS location_name, st.on_hand, st.reserved, st.quarantine, (st.on_hand - st.reserved - st.quarantine) AS atp, k.min_stock, sales.units AS sold_7d, CASE WHEN coalesce(sales.units, 0) = 0 THEN NULL ELSE round(((st.on_hand - st.reserved - st.quarantine)::numeric / (sales.units::numeric / 7)), 1) END AS days_of_inventory FROM stock st JOIN skus k ON k.id = st.sku_id JOIN locations l ON l.id = st.location_id LEFT JOIN sales ON sales.sku_id = st.sku_id AND sales.location_id = st.location_id ORDER BY l.name, k.name",
      ),
      pool.query(
        "SELECT e.id, e.code AS serial_code, e.region, e.at, e.reason, s.allocated_region FROM scan_events e JOIN serials s USING (code) WHERE e.flagged = true ORDER BY e.at DESC LIMIT 50",
      ),
      pool.query(
        "SELECT c.id, c.serial_code, c.pos_txn_id, c.order_id, c.resolution, c.created_at FROM sync_conflicts c ORDER BY c.created_at DESC LIMIT 50",
      ),
    ]);
    return {
      stock: stock.rows.map((row) => ({
        ...row,
        days_of_inventory: row.days_of_inventory === null ? null : Number(row.days_of_inventory),
        low_stock: Number(row.atp) < Number(row.min_stock),
      })),
      anomalies: anomalies.rows,
      conflicts: conflicts.rows,
    };
  });
}
