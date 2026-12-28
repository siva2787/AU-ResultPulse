import express from "express";
import { getPool } from "@resultpulse/database";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { createQueues } from "../queues.js";

export function createAdminRouter(queues: ReturnType<typeof createQueues>) {
  const router = express.Router();

  router.get("/overview", requireAuth, requireAdmin, async (_req, res, next) => {
    try {
      const pool = getPool();
      const [countsRes, pubRes, logsRes, jobCounts] = await Promise.all([
        pool.query(`
          SELECT
            (SELECT COUNT(*)::int FROM student_profiles) AS total_students,
            (SELECT COUNT(*)::int FROM student_profiles WHERE monitoring_enabled = TRUE) AS active_monitoring,
            (SELECT COUNT(*)::int FROM student_results) AS successful_retrievals,
            (SELECT COUNT(*)::int FROM student_profiles WHERE monitoring_status IN ('EXTRACTION_FAILED', 'VALIDATION_FAILED', 'PORTAL_UNAVAILABLE')) AS failed_retrievals
        `),
        pool.query(
          `SELECT id, source, event_type, exam_session, verification_status, detected_at
           FROM publication_events
           ORDER BY detected_at DESC
           LIMIT 5`
        ),
        pool.query(
          `SELECT id, job_type, status, message, timestamp
           FROM automation_logs
           ORDER BY timestamp DESC
           LIMIT 25`
        ),
        Promise.all([
          queues.publicationMonitoring.getJobCounts(),
          queues.studentAcquisition.getJobCounts(),
          queues.resultValidation.getJobCounts(),
          queues.notificationDelivery.getJobCounts(),
        ]),
      ]);

      let workerHealth: { ok: boolean; status?: unknown } = { ok: false };
      try {
        const workerPort = process.env.WORKER_PORT ?? "4001";
        const resp = await fetch(`http://localhost:${workerPort}/health`, { signal: AbortSignal.timeout(2500) });
        if (resp.ok) {
          workerHealth = { ok: true, status: await resp.json() };
        }
      } catch {
        workerHealth = { ok: false };
      }

      res.json({
        metrics: countsRes.rows[0],
        publicationEvents: pubRes.rows,
        recentLogs: logsRes.rows,
        queues: {
          publicationMonitoring: jobCounts[0],
          studentAcquisition: jobCounts[1],
          resultValidation: jobCounts[2],
          notificationDelivery: jobCounts[3],
        },
        workerHealth,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/trigger-watcher", requireAuth, requireAdmin, async (_req, res, next) => {
    try {
      const job = await queues.publicationMonitoring.add("admin-manual-check", { manual: true });
      res.json({ triggered: true, jobId: job.id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
