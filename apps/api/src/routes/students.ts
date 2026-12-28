import express from "express";
import {
  getPool,
  getUserWithProfile,
  logAuditEvent,
  upsertUserAndProfile,
} from "@resultpulse/database";
import { createLogger, encryptSensitive } from "@resultpulse/shared";
import { profileUpdateSchema, studentRegistrationSchema } from "@resultpulse/validation";
import { requireAuth } from "../middleware/auth.js";

const logger = createLogger("api:students");
export const studentsRouter = express.Router();

studentsRouter.post("/register-profile", requireAuth, async (req, res, next) => {
  try {
    const parsed = studentRegistrationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }

    const input = parsed.data;
    const authUser = req.authUser!;
    const dobEncrypted = encryptSensitive(input.dateOfBirth);

    const { user, profile } = await upsertUserAndProfile({
      userId: authUser.id,
      fullName: input.fullName,
      email: authUser.email || input.email,
      phone: input.phone,
      emailVerified: authUser.emailVerified,
      registrationNumber: input.registrationNumber,
      dobEncrypted,
      institution: input.institution,
      department: input.department,
      regulation: input.regulation,
      role: authUser.role,
    });

    await logAuditEvent({
      userId: authUser.id,
      action: "STUDENT_PROFILE_REGISTERED",
      resourceType: "student_profile",
      resourceId: profile.id,
    });

    logger.info("Student profile registered", { userId: user.id, profileId: profile.id });
    res.status(201).json({ user, profile });
  } catch (err: unknown) {
    if (typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "23505") {
      res.status(409).json({ error: "Registration number or email is already registered" });
      return;
    }
    next(err);
  }
});

studentsRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const authUser = req.authUser!;
    const { user, profile, monitoringJob } = await getUserWithProfile(authUser.id);
    if (!user || !profile) {
      res.status(404).json({ error: "Student profile not found", needsProfileSetup: true });
      return;
    }

    const pool = getPool();
    const [resultsCountRes, logsRes, unreadRes, latestPubRes] = await Promise.all([
      pool.query<{ semesters: string; subjects: string; latest_status: string | null }>(
        `SELECT
           COUNT(DISTINCT sr.id)::text AS semesters,
           COUNT(sub.id)::text AS subjects,
           (SELECT result_status FROM student_results WHERE student_profile_id = $1 ORDER BY retrieved_at DESC LIMIT 1) AS latest_status
         FROM student_results sr
         LEFT JOIN subject_results sub ON sub.student_result_id = sr.id
         WHERE sr.student_profile_id = $1`,
        [profile.id]
      ),
      pool.query(
        `SELECT id, job_type, status, message, timestamp
         FROM automation_logs
         WHERE student_profile_id = $1
         ORDER BY timestamp DESC
         LIMIT 10`,
        [profile.id]
      ),
      pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM notifications WHERE user_id = $1 AND read_at IS NULL`,
        [authUser.id]
      ),
      pool.query(
        `SELECT exam_session, verification_status, detected_at
         FROM publication_events
         ORDER BY detected_at DESC
         LIMIT 1`
      ),
    ]);

    res.json({
      user,
      profile,
      monitoringJob,
      summary: {
        semesterCount: Number(resultsCountRes.rows[0]?.semesters ?? 0),
        subjectCount: Number(resultsCountRes.rows[0]?.subjects ?? 0),
        latestResultStatus: resultsCountRes.rows[0]?.latest_status ?? null,
        unreadNotifications: Number(unreadRes.rows[0]?.count ?? 0),
        latestPublication: latestPubRes.rows[0] ?? null,
      },
      recentActivity: logsRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

studentsRouter.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
      return;
    }
    const authUser = req.authUser!;
    const pool = getPool();

    if (parsed.data.fullName || parsed.data.phone) {
      await pool.query(
        `UPDATE users
         SET full_name = COALESCE($2, full_name),
             phone = COALESCE($3, phone),
             updated_at = NOW()
         WHERE id = $1`,
        [authUser.id, parsed.data.fullName ?? null, parsed.data.phone ?? null]
      );
    }

    const profileRes = await pool.query(
      `UPDATE student_profiles
       SET institution = COALESCE($2, institution),
           department = COALESCE($3, department),
           regulation = COALESCE($4, regulation),
           notify_email = COALESCE($5, notify_email),
           notify_push = COALESCE($6, notify_push),
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING id, user_id, registration_number, institution, department, regulation,
                 monitoring_enabled, monitoring_status, notify_email, notify_push, created_at, updated_at`,
      [
        authUser.id,
        parsed.data.institution ?? null,
        parsed.data.department ?? null,
        parsed.data.regulation ?? null,
        parsed.data.notifyEmail ?? null,
        parsed.data.notifyPush ?? null,
      ]
    );

    await logAuditEvent({
      userId: authUser.id,
      action: "STUDENT_PROFILE_UPDATED",
      resourceType: "student_profile",
      resourceId: profileRes.rows[0]?.id ?? null,
    });

    res.json({ profile: profileRes.rows[0] });
  } catch (err) {
    next(err);
  }
});

studentsRouter.delete("/me", requireAuth, async (req, res, next) => {
  try {
    const authUser = req.authUser!;
    await logAuditEvent({
      userId: authUser.id,
      action: "ACCOUNT_DELETED",
      resourceType: "user",
      resourceId: authUser.id,
    });

    await getPool().query(`DELETE FROM users WHERE id = $1`, [authUser.id]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
