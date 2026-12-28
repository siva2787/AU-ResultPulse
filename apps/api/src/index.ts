import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import * as Sentry from "@sentry/node";
import { getPool } from "@resultpulse/database";
import { createLogger } from "@resultpulse/shared";
import { createQueues, getRedisConnection } from "./queues.js";
import { studentsRouter } from "./routes/students.js";
import { createMonitoringRouter } from "./routes/monitoring.js";
import { resultsRouter } from "./routes/results.js";
import { notificationsRouter } from "./routes/notifications.js";
import { createAdminRouter } from "./routes/admin.js";

const logger = createLogger("api:server");

if (process.env.SENTRY_DSN) {
  Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0.1 });
}

const app = express();
const queues = createQueues();

app.use(helmet());
app.use(
  cors({
    origin: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json({ limit: "256kb" }));
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get("/health", async (_req, res) => {
  let dbOk = false;
  let redisOk = false;
  try {
    await getPool().query("SELECT 1");
    dbOk = true;
  } catch {
    dbOk = false;
  }
  try {
    const pong = await getRedisConnection().ping();
    redisOk = pong === "PONG";
  } catch {
    redisOk = false;
  }
  res.status(dbOk && redisOk ? 200 : 503).json({
    service: "resultpulse-api",
    status: dbOk && redisOk ? "healthy" : "degraded",
    postgres: dbOk,
    redis: redisOk,
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/students", studentsRouter);
app.use("/api/monitoring", createMonitoringRouter(queues));
app.use("/api/results", resultsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/admin", createAdminRouter(queues));

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error("Unhandled API error", { error: err.message });
  if (process.env.SENTRY_DSN) {
    Sentry.captureException(err);
  }
  res.status(500).json({ error: "Internal server error" });
});

const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, () => {
  logger.info(`ResultPulse API listening on port ${port}`);
});
