import cors from "@fastify/cors";
import Fastify, { type FastifyServerOptions } from "fastify";
import { ZodError } from "zod";
import { pool } from "./db.js";
import { commandCenterRoutes } from "./routes/commandCenter.js";
import { orderRoutes } from "./routes/orders.js";
import { posRoutes } from "./routes/pos.js";
import { verifyRoutes } from "./routes/verify.js";

export function buildServer(options: FastifyServerOptions = {}) {
  const app = Fastify({ logger: options.logger ?? process.env.NODE_ENV !== "test", ...options });
  void app.register(cors, { origin: true });
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) return reply.code(400).send({ error: "Input tidak valid.", details: error.issues });
    const statusCode = error instanceof Error && "statusCode" in error && typeof error.statusCode === "number" ? error.statusCode : 500;
    app.log.error(error);
    return reply.code(statusCode).send({ error: statusCode === 500 ? "Terjadi kesalahan internal." : error instanceof Error ? error.message : "Request gagal." });
  });
  app.get("/health", async () => ({ status: "ok" }));
  void app.register(verifyRoutes);
  void app.register(orderRoutes);
  void app.register(posRoutes);
  void app.register(commandCenterRoutes);
  app.addHook("onClose", async () => pool.end());
  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = buildServer();
  const port = Number(process.env.PORT ?? 3000);
  app.listen({ host: "0.0.0.0", port }).catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
}
