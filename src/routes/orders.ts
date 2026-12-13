import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { inTransaction } from "../db.js";

const lineSchema = z.object({ sku_id: z.string().min(1), qty: z.number().int().positive() });
const orderSchema = z.object({
  channel: z.enum(["web", "marketplace", "store"]).default("web"),
  location_id: z.string().min(1),
  lines: z.array(lineSchema).min(1),
});

class HttpError extends Error {
  constructor(readonly statusCode: number, message: string) {
    super(message);
  }
}

export async function orderRoutes(app: FastifyInstance): Promise<void> {
  app.post("/orders", async (request, reply) => {
    const key = request.headers["idempotency-key"];
    if (typeof key !== "string" || !key.trim()) return reply.code(400).send({ error: "Header Idempotency-Key wajib diisi." });
    const body = orderSchema.parse(request.body);
    const totals = new Map<string, number>();
    for (const line of body.lines) totals.set(line.sku_id, (totals.get(line.sku_id) ?? 0) + line.qty);
    const sorted = [...totals.entries()].sort(([a], [b]) => a.localeCompare(b));

    const result = await inTransaction(async (client) => {
      const created = await client.query(
        "INSERT INTO orders (channel, location_id, status, idempotency_key) VALUES ($1, $2, 'reserved', $3) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id, status",
        [body.channel, body.location_id, key],
      );
      if (!created.rowCount) {
        const existing = await client.query("SELECT id, status FROM orders WHERE idempotency_key = $1", [key]);
        const existingLines = await client.query("SELECT sku_id, qty FROM order_lines WHERE order_id = $1 ORDER BY sku_id", [existing.rows[0].id]);
        const same = JSON.stringify(existingLines.rows) === JSON.stringify(sorted.map(([sku_id, qty]) => ({ sku_id, qty })));
        if (!same) throw new HttpError(409, "Idempotency-Key sudah digunakan dengan isi order berbeda.");
        return { ...existing.rows[0], replayed: true };
      }
      const order = created.rows[0] as { id: string; status: string };
      for (const [skuId, qty] of sorted) {
        const reserved = await client.query(
          "UPDATE stock SET reserved = reserved + $3 WHERE sku_id = $1 AND location_id = $2 AND on_hand - reserved - quarantine >= $3 RETURNING sku_id",
          [skuId, body.location_id, qty],
        );
        if (!reserved.rowCount) throw new HttpError(409, "Stok tersedia tidak cukup untuk SKU " + skuId + ".");
        await client.query("INSERT INTO order_lines (order_id, sku_id, qty) VALUES ($1, $2, $3)", [order.id, skuId, qty]);
      }
      return { ...order, replayed: false };
    });
    return reply.code(result.replayed ? 200 : 201).send(result);
  });

  app.post("/orders/:id/pay", async (request, reply) => transitionOrder(request, reply, "reserved", "paid"));
  app.post("/orders/:id/fulfill", async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const order = await inTransaction(async (client) => {
      const updated = await client.query("UPDATE orders SET status = 'fulfilled' WHERE id = $1 AND status = 'paid' RETURNING id", [id]);
      if (!updated.rowCount) throw new HttpError(409, "Order harus berstatus paid untuk dipenuhi.");
      const lines = await client.query("SELECT sku_id, qty FROM order_lines WHERE order_id = $1 ORDER BY sku_id", [id]);
      const location = await client.query("SELECT location_id FROM orders WHERE id = $1", [id]);
      for (const line of lines.rows) {
        const result = await client.query(
          "UPDATE stock SET on_hand = on_hand - $3, reserved = reserved - $3 WHERE sku_id = $1 AND location_id = $2 AND reserved >= $3 AND on_hand - quarantine >= $3 RETURNING sku_id",
          [line.sku_id, location.rows[0].location_id, line.qty],
        );
        if (!result.rowCount) throw new HttpError(409, "Stok berubah sebelum pemenuhan order.");
      }
      return { id, status: "fulfilled" };
    });
    return order;
  });

  app.post("/orders/:id/cancel", async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
    const result = await inTransaction(async (client) => {
      const current = await client.query("SELECT status, location_id FROM orders WHERE id = $1 FOR UPDATE", [id]);
      const status = current.rows[0]?.status as string | undefined;
      if (status !== "reserved" && status !== "paid" && status !== "needs_reallocation") {
        throw new HttpError(409, "Order tidak bisa dibatalkan pada status saat ini.");
      }
      await client.query("UPDATE orders SET status = 'cancelled' WHERE id = $1", [id]);
      // needs_reallocation already gave its reservation back during POS sync.
      if (status !== "needs_reallocation") {
        const lines = await client.query("SELECT sku_id, qty FROM order_lines WHERE order_id = $1 ORDER BY sku_id", [id]);
        for (const line of lines.rows) {
          await client.query("UPDATE stock SET reserved = reserved - $3 WHERE sku_id = $1 AND location_id = $2", [line.sku_id, current.rows[0].location_id, line.qty]);
        }
      }
      return { id, status: "cancelled" };
    });
    return result;
  });
}

async function transitionOrder(request: FastifyRequest, reply: FastifyReply, from: string, to: string) {
  const { id } = z.object({ id: z.string().uuid() }).parse(request.params);
  const result = await inTransaction(async (client) => client.query(
    "UPDATE orders SET status = $3 WHERE id = $1 AND status = $2 RETURNING id, status",
    [id, from, to],
  ));
  if (!result.rowCount) return reply.code(409).send({ error: "Order tidak berada pada status " + from + "." });
  return result.rows[0];
}
