import express from "express";
import { getPool, getUserWithProfile } from "@resultpulse/database";
import { requireAuth } from "../middleware/auth.js";

export const resultsRouter = express.Router();

resultsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const authUser = req.authUser!;
    const { profile } = await getUserWithProfile(authUser.id);
    if (!profile) {
      res.status(404).json({ error: "Student profile not found" });
      return;
    }

    const pool = getPool();
    const resultsRes = await pool.query(
      `SELECT
         sr.id,
         sr.semester,
         sr.result_status,
         sr.source_url,
         sr.retrieved_at,
         sr.verified_at,
         es.name AS exam_session
       FROM student_results sr
       JOIN examination_sessions es ON es.id = sr.examination_session_id
       WHERE sr.student_profile_id = $1
       ORDER BY sr.semester DESC, sr.retrieved_at DESC`,
      [profile.id]
    );

    const resultsWithSubjects = await Promise.all(
      resultsRes.rows.map(async (row) => {
        const subRes = await pool.query(
          `SELECT subject_code, subject_name, grade, result_status
           FROM subject_results
           WHERE student_result_id = $1
           ORDER BY subject_code ASC`,
          [row.id]
        );
        return { ...row, subjects: subRes.rows };
      })
    );

    res.json({
      registrationNumber: profile.registration_number,
      results: resultsWithSubjects,
    });
  } catch (err) {
    next(err);
  }
});
