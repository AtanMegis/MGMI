import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { inTransaction } from "../db.js";

const transactionSchema = z.object({
  client_txn_id: z.string().trim().min(1).max(120),
  store_id: z.string().trim().min(1),
  serial_codes: z.array(z.string().trim().min(1)).min(1).max(50).refine((codes) => new Set(codes).size === codes.length, "Kode serial tidak boleh berulang."),
  sold_at: z.string().datetime({ offset: true }).default(() => new Date().toISOString()),
});

class SyncError extends Error {
  constructor(readonly statusCode: number, message: string) {
    super(message);
  }
}

export async function posRoutes(app: FastifyInstance): Promise<void> {
  app.post("/pos/sync", async (request, reply) => {
    const body = z.object({ transactions: z.array(transactionSchema).min(1).max(100) }).parse(request.body);
    try {
      const result = await inTransaction(async (client) => {
        const results = [];
        for (const transaction of body.transactions) {
          const inserted = await client.query(
            "INSERT INTO pos_transactions (client_txn_id, store_id, serial_codes, sold_at, result) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (client_txn_id) DO NOTHING RETURNING client_txn_id",
            [transaction.client_txn_id, transaction.store_id, transaction.serial_codes, transaction.sold_at, JSON.stringify({ state: "processing" })],
          );
          if (!inserted.rowCount) {
            const existing = await client.query("SELECT result FROM pos_transactions WHERE client_txn_id = $1", [transaction.client_txn_id]);
            results.push({ client_txn_id: transaction.client_txn_id, replayed: true, result: existing.rows[0].result });
            continue;
          }

          const sales = [];
          for (const code of transaction.serial_codes) {
            const serial = await client.query(
              "SELECT code, sku_id, status, location_id FROM serials WHERE code = $1 FOR UPDATE",
              [code],
            );
            if (!serial.rowCount) throw new SyncError(409, "Serial tidak ditemukan: " + code);
            const item = serial.rows[0] as { code: string; sku_id: string; status: string; location_id: string | null };
            if (item.status !== "at_store" || item.location_id !== transaction.store_id) {
              throw new SyncError(409, "Serial " + code + " tidak tersedia di toko ini.");
            }

            const conflictOrder = await client.query(
              "SELECT o.id FROM orders o JOIN order_lines l ON l.order_id = o.id WHERE o.location_id = $1 AND o.status IN ('reserved','paid') AND l.sku_id = $2 AND l.qty > 0 ORDER BY o.created_at, o.id LIMIT 1 FOR UPDATE OF o",
              [transaction.store_id, item.sku_id],
            );
            if (conflictOrder.rowCount) {
              const orderId = conflictOrder.rows[0].id as string;
              const lines = await client.query("SELECT sku_id, qty FROM order_lines WHERE order_id = $1 ORDER BY sku_id", [orderId]);
              await client.query("UPDATE orders SET status = 'needs_reallocation' WHERE id = $1", [orderId]);
              for (const line of lines.rows) {
                await client.query(
                  "UPDATE stock SET reserved = reserved - $3 WHERE sku_id = $1 AND location_id = $2",
                  [line.sku_id, transaction.store_id, line.qty],
                );
              }
              await client.query(
                "INSERT INTO sync_conflicts (serial_code, pos_txn_id, order_id, resolution) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING",
                [code, transaction.client_txn_id, orderId, "offline_sale_wins_order_needs_reallocation"],
              );
            }

            const stock = await client.query(
              "UPDATE stock SET on_hand = on_hand - 1 WHERE sku_id = $1 AND location_id = $2 AND on_hand - reserved - quarantine >= 1 RETURNING on_hand",
              [item.sku_id, transaction.store_id],
            );
            if (!stock.rowCount) throw new SyncError(409, "Stok fisik tidak cukup untuk serial " + code + ".");
            await client.query("UPDATE serials SET status = 'sold' WHERE code = $1 AND status = 'at_store'", [code]);
            await client.query("INSERT INTO serial_events (code, from_status, to_status, actor) VALUES ($1, 'at_store', 'sold', 'pos-sync')", [code]);
            sales.push({ serial_code: code, sku_id: item.sku_id, on_hand: stock.rows[0].on_hand });
          }
          const saved = { accepted: true, sales };
          await client.query("UPDATE pos_transactions SET result = $2 WHERE client_txn_id = $1", [transaction.client_txn_id, JSON.stringify(saved)]);
          results.push({ client_txn_id: transaction.client_txn_id, replayed: false, result: saved });
        }
        return { results };
      });
      return result;
    } catch (error) {
      if (error instanceof SyncError) return reply.code(error.statusCode).send({ error: error.message });
      throw error;
    }
  });
}
