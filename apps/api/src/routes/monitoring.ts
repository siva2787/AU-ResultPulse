import express from "express";
import {
  getPool,
  getUserWithProfile,
  logAuditEvent,
  updateMonitoringState,
} from "@resultpulse/database";
import { PortalSessionManager } from "@resultpulse/portal-adapters";
import { createLogger } from "@resultpulse/shared";
import { monitoringToggleSchema, portalHandoffSchema } from "@resultpulse/validation";
import { requireAuth } from "../middleware/auth.js";
import { createQueues } from "../queues.js";

const logger = createLogger("api:monitoring");
const sessionManager = new PortalSessionManager();

export function createMonitoringRouter(queues: ReturnType<typeof createQueues>) {
  const router = express.Router();

  router.post("/activate", requireAuth, async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      const { user, profile } = await getUserWithProfile(authUser.id);
      if (!user || !profile) {
        res.status(404).json({ error: "Complete student registration before activating automation" });
        return;
      }
      if (!user.consent_accepted_at) {
        res.status(400).json({ error: "Explicit monitoring consent is required" });
        return;
      }

      await updateMonitoringState(profile.id, "AUTOMATION_ACTIVATING", {
        enabled: true,
        jobType: "ACTIVATION",
        message: "Student initiated READY TO AUTOMATE activation",
      });

      const pollMs = Number(process.env.PORTAL_POLL_INTERVAL_MS ?? 600000);
      const nextCheck = new Date(Date.now() + pollMs);

      await getPool().query(
        `INSERT INTO monitoring_jobs (student_profile_id, status, last_checked_at, next_check_at)
         VALUES ($1, 'ACTIVE', NOW(), $2)
         ON CONFLICT (student_profile_id) DO UPDATE SET
           status = 'ACTIVE',
           next_check_at = EXCLUDED.next_check_at,
           failure_reason = NULL,
           updated_at = NOW()`,
        [profile.id, nextCheck.toISOString()]
      );

      await updateMonitoringState(profile.id, "MONITORING_ACTIVE", {
        enabled: true,
        jobType: "ACTIVATION",
        message: "Monitoring profile activated and enrolled in publication watcher",
      });

      await queues.publicationMonitoring.add(
        "initial-signal-check",
        { triggeredByUserId: authUser.id },
        { jobId: `init-check-${Date.now()}` }
      );

      await logAuditEvent({
        userId: authUser.id,
        action: "AUTOMATION_ACTIVATED",
        resourceType: "student_profile",
        resourceId: profile.id,
      });

      logger.info("Monitoring activated", { profileId: profile.id });
      res.json({
        activated: true,
        monitoringStatus: "MONITORING_ACTIVE",
        nextCheckAt: nextCheck.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/toggle", requireAuth, async (req, res, next) => {
    try {
      const parsed = monitoringToggleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
        return;
      }

      const authUser = req.authUser!;
      const { profile } = await getUserWithProfile(authUser.id);
      if (!profile) {
        res.status(404).json({ error: "Student profile not found" });
        return;
      }

      const nextState = parsed.data.enabled ? "MONITORING_ACTIVE" : "MONITORING_PAUSED";
      await updateMonitoringState(profile.id, nextState, {
        enabled: parsed.data.enabled,
        jobType: "USER_TOGGLE",
        message: parsed.data.enabled ? "Monitoring resumed by student" : "Monitoring paused by student",
      });

      res.json({ monitoringEnabled: parsed.data.enabled, monitoringStatus: nextState });
    } catch (err) {
      next(err);
    }
  });

  router.post("/handoff", requireAuth, async (req, res, next) => {
    try {
      const parsed = portalHandoffSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid portal session handoff payload" });
        return;
      }

      const authUser = req.authUser!;
      const { profile } = await getUserWithProfile(authUser.id);
      if (!profile) {
        res.status(404).json({ error: "Student profile not found" });
        return;
      }

      const encryptedCookies = sessionManager.encryptSession(parsed.data.cookies);
      const expiresAt = parsed.data.expiresAt ?? new Date(Date.now() + 30 * 60_000).toISOString();

      await getPool().query(
        `INSERT INTO portal_sessions (student_profile_id, encrypted_cookies, expires_at, status, updated_at)
         VALUES ($1, $2, $3, 'VALID', NOW())
         ON CONFLICT (student_profile_id) DO UPDATE SET
           encrypted_cookies = EXCLUDED.encrypted_cookies,
           expires_at = EXCLUDED.expires_at,
           status = 'VALID',
           updated_at = NOW()`,
        [profile.id, encryptedCookies, expiresAt]
      );

      await updateMonitoringState(profile.id, "ACQUISITION_QUEUED", {
        jobType: "VERIFICATION_HANDOFF",
        message: "Authorized portal session received; queued result acquisition",
      });

      await queues.studentAcquisition.add(
        "acquire-student-result",
        { studentProfileId: profile.id, userId: authUser.id, registrationNumber: profile.registration_number },
        { attempts: 3, backoff: { type: "exponential", delay: 10000 } }
      );

      res.json({ queued: true, monitoringStatus: "ACQUISITION_QUEUED" });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
