import { Queue } from "bullmq";
import {
  getPool,
  recordPublicationEvent,
  storeVerifiedResult,
  updateMonitoringState,
} from "@resultpulse/database";
import { AffiliatedCollegePortalAdapter } from "@resultpulse/portal-adapters";
import { ResultValidator } from "@resultpulse/result-parser";
import { createLogger, type NormalizedResultPayload } from "@resultpulse/shared";
import { deliverNotifications, type NotificationJobData } from "./notifications.js";

const logger = createLogger("worker:processors");
const portalAdapter = new AffiliatedCollegePortalAdapter();
const validator = new ResultValidator();

export interface WorkerQueues {
  studentAcquisition: Queue;
  resultValidation: Queue;
  notificationDelivery: Queue;
}

export async function processPublicationMonitoring(queues: WorkerQueues): Promise<void> {
  const signal = await portalAdapter.checkPublicationSignals();
  const pool = getPool();

  // Update last_checked_at for active monitoring jobs
  const pollMs = Number(process.env.PORTAL_POLL_INTERVAL_MS ?? 600000);
  await pool.query(
    `UPDATE monitoring_jobs
     SET last_checked_at = NOW(),
         next_check_at = NOW() + ($1 || ' milliseconds')::interval,
         updated_at = NOW()
     WHERE status = 'ACTIVE'`,
    [String(pollMs)]
  );

  if (signal.status === "NO_NEW_PUBLICATION" || signal.status === "SERVICE_UNAVAILABLE") {
    logger.info("Publication check completed", {
      status: signal.status,
      portalReachable: signal.portalReachable,
    });
    return;
  }

  const eventRecord = await recordPublicationEvent({
    source: signal.source,
    eventType: "RESULT_ANNOUNCEMENT",
    examSession: signal.examSession,
    contentHash: signal.contentHash,
    verificationStatus: signal.status,
    evidenceMetadata: signal.evidenceMetadata,
  });

  if (!eventRecord.inserted) {
    logger.info("Publication signal already recorded; skipping duplicate fan-out", {
      publicationEventId: eventRecord.id,
    });
    return;
  }

  logger.info("New publication event detected", {
    publicationEventId: eventRecord.id,
    examSession: signal.examSession,
    portalReachable: signal.portalReachable,
  });

  if (!signal.portalReachable) {
    return;
  }

  // Fan out acquisition jobs for active students
  const students = await pool.query<{
    id: string;
    user_id: string;
    registration_number: string;
  }>(
    `SELECT id, user_id, registration_number
     FROM student_profiles
     WHERE monitoring_enabled = TRUE
       AND monitoring_status IN ('MONITORING_ACTIVE', 'NOTIFICATION_SENT', 'PORTAL_UNAVAILABLE', 'RETRY_SCHEDULED')`
  );

  for (const student of students.rows) {
    await updateMonitoringState(student.id, "PUBLICATION_DETECTED", {
      jobType: "PUBLICATION_WATCHER",
      message: `Detected publication signal for ${signal.examSession}`,
    });
    await updateMonitoringState(student.id, "RESULT_AVAILABILITY_CONFIRMED", {
      jobType: "PUBLICATION_WATCHER",
      message: "Verified COE portal availability; queueing acquisition",
    });
    await updateMonitoringState(student.id, "ACQUISITION_QUEUED", {
      jobType: "PUBLICATION_WATCHER",
      message: "Enqueued student result acquisition job",
    });

    await queues.studentAcquisition.add(
      "acquire-student-result",
      {
        studentProfileId: student.id,
        userId: student.user_id,
        registrationNumber: student.registration_number,
        publicationEventId: eventRecord.id,
        examSession: signal.examSession,
      },
      {
        jobId: `acq-${student.id}-${eventRecord.id}`,
        attempts: 3,
        backoff: { type: "exponential", delay: 15000 },
      }
    );
  }
}

export async function processStudentAcquisition(
  data: {
    studentProfileId: string;
    userId: string;
    registrationNumber: string;
    publicationEventId?: string;
    examSession?: string;
  },
  queues: WorkerQueues
): Promise<void> {
  const pool = getPool();
  const sessRes = await pool.query<{ encrypted_cookies: string; expires_at: Date; status: string }>(
    `SELECT encrypted_cookies, expires_at, status
     FROM portal_sessions
     WHERE student_profile_id = $1 AND status = 'VALID'`,
    [data.studentProfileId]
  );

  const session = sessRes.rows[0];
  const outcome = await portalAdapter.acquireStudentResult({
    registrationNumber: data.registrationNumber,
    encryptedCookies: session?.encrypted_cookies ?? null,
    cookiesExpiresAt: session?.expires_at ?? null,
  });

  if (outcome.status === "CAPTCHA_ACTION_REQUIRED" || outcome.status === "AUTHENTICATION_REQUIRED") {
    await updateMonitoringState(data.studentProfileId, outcome.status, {
      jobType: "ACQUISITION",
      message: outcome.reason ?? "Portal verification required",
      failureReason: outcome.reason ?? null,
    });

    const notifJob: NotificationJobData = {
      userId: data.userId,
      studentProfileId: data.studentProfileId,
      type: "AUTHENTICATION_REQUIRED",
      title: "Portal Verification Needed",
      message:
        outcome.reason ??
        "Results may be available. Please complete the authorized COE CAPTCHA verification handoff in ResultPulse.",
      examSession: data.examSession,
      idempotencyKey: `auth-req-${data.studentProfileId}-${data.publicationEventId ?? "manual"}`,
    };
    await queues.notificationDelivery.add("send-notification", notifJob);
    return;
  }

  if (outcome.status === "PORTAL_UNAVAILABLE") {
    await updateMonitoringState(data.studentProfileId, "PORTAL_UNAVAILABLE", {
      jobType: "ACQUISITION",
      message: outcome.reason ?? "COE portal temporarily unavailable",
      failureReason: outcome.reason ?? null,
    });
    throw new Error(outcome.reason ?? "Portal unavailable");
  }

  if (outcome.status === "EXTRACTION_FAILED" || !outcome.result) {
    await updateMonitoringState(data.studentProfileId, "EXTRACTION_FAILED", {
      jobType: "ACQUISITION",
      message: outcome.reason ?? "Failed to extract HTML result table",
      failureReason: outcome.reason ?? null,
    });
    return;
  }

  await updateMonitoringState(data.studentProfileId, "AUTHENTICATION_VALIDATED", {
    jobType: "ACQUISITION",
    message: "Authorized portal session validated",
  });
  await updateMonitoringState(data.studentProfileId, "RESULT_EXTRACTED", {
    jobType: "ACQUISITION",
    message: `Extracted ${outcome.result.subjects.length} subject records`,
  });

  await queues.resultValidation.add("validate-and-store", {
    studentProfileId: data.studentProfileId,
    userId: data.userId,
    registrationNumber: data.registrationNumber,
    publicationEventId: data.publicationEventId,
    payload: outcome.result,
  });
}

export async function processResultValidation(
  data: {
    studentProfileId: string;
    userId: string;
    registrationNumber: string;
    publicationEventId?: string;
    payload: NormalizedResultPayload;
  },
  queues: WorkerQueues
): Promise<void> {
  const check = validator.validate(data.payload, data.registrationNumber);
  if (!check.valid || !check.data) {
    await updateMonitoringState(data.studentProfileId, "VALIDATION_FAILED", {
      jobType: "VALIDATION",
      message: check.reasons.join("; "),
      failureReason: check.reasons.join("; "),
    });
    return;
  }

  await updateMonitoringState(data.studentProfileId, "RESULT_VERIFIED", {
    jobType: "VALIDATION",
    message: `Verified ${check.data.subjects.length} subjects for ${check.data.examSession}`,
  });

  const stored = await storeVerifiedResult(
    data.studentProfileId,
    check.data,
    data.publicationEventId
  );

  await updateMonitoringState(data.studentProfileId, "RESULT_STORED", {
    jobType: "STORAGE",
    message: stored.created
      ? `Stored new result record (${check.data.examSession} Sem ${check.data.semester})`
      : `Result record already stored (${check.data.examSession} Sem ${check.data.semester})`,
    failureReason: null,
  });

  if (stored.created) {
    const notifJob: NotificationJobData = {
      userId: data.userId,
      studentProfileId: data.studentProfileId,
      type: "RESULT_AVAILABLE",
      title: "Your Anna University Results Are Available",
      message: `Your ${check.data.examSession} (Semester ${check.data.semester}) results have been retrieved and verified.`,
      examSession: check.data.examSession,
      idempotencyKey: `result-avail-${stored.studentResultId}`,
    };
    await queues.notificationDelivery.add("send-notification", notifJob);
  }
}

export async function processNotificationDelivery(data: NotificationJobData): Promise<void> {
  await deliverNotifications(data);
  if (data.type === "RESULT_AVAILABLE") {
    await updateMonitoringState(data.studentProfileId, "NOTIFICATION_SENT", {
      jobType: "NOTIFICATION",
      message: `Delivered result notification for ${data.examSession ?? "latest session"}`,
    });
  }
}
