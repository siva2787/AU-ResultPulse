import "dotenv/config";
import http from "node:http";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import * as Sentry from "@sentry/node";
import { getPool } from "@resultpulse/database";
import { createLogger } from "@resultpulse/shared";
import {
  processNotificationDelivery,
  processPublicationMonitoring,
  processResultValidation,
  processStudentAcquisition,
} from "./processors.js";

const logger = createLogger("worker:main");

if (process.env.SENTRY_DSN) {
  Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0.1 });
}

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

const publicationQueue = new Queue("publication-monitoring", { connection });
const acquisitionQueue = new Queue("student-acquisition", { connection });
const validationQueue = new Queue("result-validation", { connection });
const notificationQueue = new Queue("notification-delivery", { connection });

const queues = {
  studentAcquisition: acquisitionQueue,
  resultValidation: validationQueue,
  notificationDelivery: notificationQueue,
};

const pubWorker = new Worker(
  "publication-monitoring",
  async () => {
    await processPublicationMonitoring(queues);
  },
  { connection, concurrency: 1 }
);

const acqWorker = new Worker(
  "student-acquisition",
  async (job) => {
    await processStudentAcquisition(job.data, queues);
  },
  { connection, concurrency: 2, limiter: { max: 5, duration: 60_000 } }
);

const valWorker = new Worker(
  "result-validation",
  async (job) => {
    await processResultValidation(job.data, queues);
  },
  { connection, concurrency: 4 }
);

const notifWorker = new Worker(
  "notification-delivery",
  async (job) => {
    await processNotificationDelivery(job.data);
  },
  { connection, concurrency: 4 }
);

for (const w of [pubWorker, acqWorker, valWorker, notifWorker]) {
  w.on("failed", (job, err) => {
    logger.error(`Worker job failed on ${w.name}`, {
      jobId: job?.id,
      error: err.message,
    });
    if (process.env.SENTRY_DSN) {
      Sentry.captureException(err);
    }
  });
}

async function schedulePublicationWatcher() {
  const intervalMs = Number(process.env.PORTAL_POLL_INTERVAL_MS ?? 600_000);
  await publicationQueue.upsertJobScheduler(
    "official-coe-publication-watcher",
    { every: intervalMs },
    { name: "scheduled-publication-check", data: { scheduled: true } }
  );
  logger.info("Scheduled publication watcher", { intervalMs });
}

const workerPort = Number(process.env.WORKER_PORT ?? 4001);
const healthServer = http.createServer(async (req, res) => {
  if (req.url === "/health") {
    let dbOk = false;
    let redisOk = false;
    try {
      await getPool().query("SELECT 1");
      dbOk = true;
    } catch {
      dbOk = false;
    }
    try {
      redisOk = (await connection.ping()) === "PONG";
    } catch {
      redisOk = false;
    }
    res.writeHead(dbOk && redisOk ? 200 : 503, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        service: "resultpulse-worker",
        status: dbOk && redisOk ? "healthy" : "degraded",
        workers: {
          publicationMonitoring: pubWorker.isRunning(),
          studentAcquisition: acqWorker.isRunning(),
          resultValidation: valWorker.isRunning(),
          notificationDelivery: notifWorker.isRunning(),
        },
        postgres: dbOk,
        redis: redisOk,
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }
  res.writeHead(404);
  res.end();
});

healthServer.listen(workerPort, () => {
  logger.info(`Worker health server listening on port ${workerPort}`);
  schedulePublicationWatcher().catch((err) => {
    logger.error("Failed to schedule publication watcher", { error: err.message });
  });
});
