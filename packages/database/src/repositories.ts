import { getPool } from "./pool.js";
import type {
  MonitoringState,
  NormalizedResultPayload,
  PublicationSignalStatus,
} from "@resultpulse/shared";

export interface UserRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: "student" | "admin";
  email_verified: boolean;
  consent_accepted_at: string | null;
  created_at: string;
}

export interface SafeStudentProfile {
  id: string;
  user_id: string;
  registration_number: string;
  institution: string | null;
  department: string | null;
  regulation: string | null;
  monitoring_enabled: boolean;
  monitoring_status: MonitoringState;
  notify_email: boolean;
  notify_push: boolean;
  created_at: string;
  updated_at: string;
}

export async function upsertUserAndProfile(input: {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  registrationNumber: string;
  dobEncrypted: string;
  institution?: string;
  department?: string;
  regulation?: string;
  role?: "student" | "admin";
}): Promise<{ user: UserRecord; profile: SafeStudentProfile }> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRes = await client.query<UserRecord>(
      `INSERT INTO users (id, full_name, email, phone, role, email_verified, consent_accepted_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (id) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         phone = EXCLUDED.phone,
         email_verified = EXCLUDED.email_verified,
         consent_accepted_at = COALESCE(users.consent_accepted_at, NOW()),
         updated_at = NOW()
       RETURNING id, full_name, email, phone, role, email_verified, consent_accepted_at, created_at`,
      [
        input.userId,
        input.fullName,
        input.email,
        input.phone,
        input.role ?? "student",
        input.emailVerified,
      ]
    );

    const profileRes = await client.query<SafeStudentProfile>(
      `INSERT INTO student_profiles (
         user_id, registration_number, date_of_birth_encrypted,
         institution, department, regulation, monitoring_status
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'CONSENT_CONFIRMED')
       ON CONFLICT (user_id) DO UPDATE SET
         institution = COALESCE(EXCLUDED.institution, student_profiles.institution),
         department = COALESCE(EXCLUDED.department, student_profiles.department),
         regulation = COALESCE(EXCLUDED.regulation, student_profiles.regulation),
         updated_at = NOW()
       RETURNING id, user_id, registration_number, institution, department, regulation,
                 monitoring_enabled, monitoring_status, notify_email, notify_push, created_at, updated_at`,
      [
        input.userId,
        input.registrationNumber,
        input.dobEncrypted,
        input.institution ?? null,
        input.department ?? null,
        input.regulation ?? null,
      ]
    );

    await client.query("COMMIT");
    return { user: userRes.rows[0], profile: profileRes.rows[0] };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function getUserWithProfile(userId: string): Promise<{
  user: UserRecord | null;
  profile: SafeStudentProfile | null;
  monitoringJob: {
    status: string;
    last_checked_at: string | null;
    next_check_at: string | null;
    last_success_at: string | null;
    failure_reason: string | null;
  } | null;
}> {
  const pool = getPool();
  const userRes = await pool.query<UserRecord>(
    `SELECT id, full_name, email, phone, role, email_verified, consent_accepted_at, created_at
     FROM users WHERE id = $1`,
    [userId]
  );
  if (userRes.rowCount === 0) {
    return { user: null, profile: null, monitoringJob: null };
  }

  const profileRes = await pool.query<SafeStudentProfile>(
    `SELECT id, user_id, registration_number, institution, department, regulation,
            monitoring_enabled, monitoring_status, notify_email, notify_push, created_at, updated_at
     FROM student_profiles WHERE user_id = $1`,
    [userId]
  );
  const profile = profileRes.rows[0] ?? null;
  if (!profile) {
    return { user: userRes.rows[0], profile: null, monitoringJob: null };
  }

  const jobRes = await pool.query(
    `SELECT status, last_checked_at, next_check_at, last_success_at, failure_reason
     FROM monitoring_jobs WHERE student_profile_id = $1`,
    [profile.id]
  );

  return {
    user: userRes.rows[0],
    profile,
    monitoringJob: jobRes.rows[0] ?? null,
  };
}

export async function updateMonitoringState(
  studentProfileId: string,
  status: MonitoringState,
  opts?: { enabled?: boolean; jobType?: string; message?: string; failureReason?: string | null }
): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE student_profiles
       SET monitoring_status = $2,
           monitoring_enabled = COALESCE($3, monitoring_enabled),
           updated_at = NOW()
       WHERE id = $1`,
      [studentProfileId, status, opts?.enabled ?? null]
    );

    if (opts?.failureReason !== undefined) {
      await client.query(
        `INSERT INTO monitoring_jobs (student_profile_id, status, last_checked_at, failure_reason)
         VALUES ($1, $2, NOW(), $3)
         ON CONFLICT (student_profile_id) DO UPDATE SET
           status = EXCLUDED.status,
           last_checked_at = NOW(),
           failure_reason = EXCLUDED.failure_reason,
           updated_at = NOW()`,
        [studentProfileId, status, opts.failureReason]
      );
    }

    if (opts?.message) {
      await client.query(
        `INSERT INTO automation_logs (student_profile_id, job_type, status, message)
         VALUES ($1, $2, $3, $4)`,
        [studentProfileId, opts.jobType ?? "STATE_TRANSITION", status, opts.message]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function recordPublicationEvent(input: {
  source: string;
  eventType: string;
  examSession: string;
  contentHash: string;
  verificationStatus: PublicationSignalStatus;
  evidenceMetadata: Record<string, unknown>;
}): Promise<{ id: string; inserted: boolean }> {
  const pool = getPool();
  const res = await pool.query<{ id: string }>(
    `INSERT INTO publication_events (source, event_type, exam_session, content_hash, verification_status, evidence_metadata)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     ON CONFLICT (source, content_hash) DO NOTHING
     RETURNING id`,
    [
      input.source,
      input.eventType,
      input.examSession,
      input.contentHash,
      input.verificationStatus,
      JSON.stringify(input.evidenceMetadata),
    ]
  );
  if (res.rowCount && res.rowCount > 0) {
    return { id: res.rows[0].id, inserted: true };
  }
  const existing = await pool.query<{ id: string }>(
    `SELECT id FROM publication_events WHERE source = $1 AND content_hash = $2`,
    [input.source, input.contentHash]
  );
  return { id: existing.rows[0].id, inserted: false };
}

export async function storeVerifiedResult(
  studentProfileId: string,
  payload: NormalizedResultPayload,
  publicationEventId?: string
): Promise<{ studentResultId: string; created: boolean }> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const sessionRes = await client.query<{ id: string }>(
      `INSERT INTO examination_sessions (name, semester, publication_event_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (name, semester) DO UPDATE SET
         publication_event_id = COALESCE(examination_sessions.publication_event_id, EXCLUDED.publication_event_id)
       RETURNING id`,
      [payload.examSession, payload.semester, publicationEventId ?? null]
    );
    const examSessionId = sessionRes.rows[0].id;

    const existingRes = await client.query<{ id: string }>(
      `SELECT id FROM student_results
       WHERE student_profile_id = $1 AND examination_session_id = $2 AND semester = $3`,
      [studentProfileId, examSessionId, payload.semester]
    );

    if (existingRes.rowCount && existingRes.rowCount > 0) {
      await client.query("COMMIT");
      return { studentResultId: existingRes.rows[0].id, created: false };
    }

    const resultInsert = await client.query<{ id: string }>(
      `INSERT INTO student_results (
         student_profile_id, examination_session_id, semester, result_status, source_url, retrieved_at
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        studentProfileId,
        examSessionId,
        payload.semester,
        payload.overallStatus,
        payload.sourceUrl,
        payload.retrievedAt,
      ]
    );
    const studentResultId = resultInsert.rows[0].id;

    for (const subj of payload.subjects) {
      await client.query(
        `INSERT INTO subject_results (student_result_id, subject_code, subject_name, grade, result_status)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (student_result_id, subject_code) DO NOTHING`,
        [studentResultId, subj.subjectCode, subj.subjectName, subj.grade, subj.resultStatus]
      );
    }

    await client.query("COMMIT");
    return { studentResultId, created: true };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function createIdempotentNotification(input: {
  userId: string;
  type: string;
  title: string;
  message: string;
  idempotencyKey: string;
}): Promise<{ id: string | null; created: boolean }> {
  const pool = getPool();
  const res = await pool.query<{ id: string }>(
    `INSERT INTO notifications (user_id, type, title, message, idempotency_key)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (idempotency_key) DO NOTHING
     RETURNING id`,
    [input.userId, input.type, input.title, input.message, input.idempotencyKey]
  );
  if (res.rowCount && res.rowCount > 0) {
    return { id: res.rows[0].id, created: true };
  }
  return { id: null, created: false };
}

export async function logAuditEvent(input: {
  userId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
}): Promise<void> {
  const pool = getPool();
  await pool.query(
    `INSERT INTO audit_logs (user_id, action, resource_type, resource_id)
     VALUES ($1, $2, $3, $4)`,
    [input.userId ?? null, input.action, input.resourceType, input.resourceId ?? null]
  );
}
