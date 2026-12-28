# ResultPulse Database Schema

**Engine:** PostgreSQL 15+ (Supabase Postgres)  
**Migrations:** `supabase/migrations/001_initial_schema.sql`

---

## 1. Entity Relationship Overview

- `users` (1) -> (1) `student_profiles`
- `student_profiles` (1) -> (N) `monitoring_jobs`
- `student_profiles` (1) -> (N) `portal_sessions` (encrypted session state)
- `publication_events` (1) -> (N) `examination_sessions`
- `student_profiles` (1) -> (N) `student_results` <- (1) `examination_sessions`
- `student_results` (1) -> (N) `subject_results`
- `users` (1) -> (N) `notifications`
- `users` (1) -> (N) `push_subscriptions`
- `student_profiles` (1) -> (N) `automation_logs`
- `users` (1) -> (N) `audit_logs`

---

## 2. Tables & Key Constraints

1. **`users`**: `id` (UUID PK, matches `auth.users.id`), `full_name`, `email` (unique), `phone`, `role` (`student` | `admin`), `email_verified`, `consent_accepted_at`, `created_at`, `updated_at`.
2. **`student_profiles`**: `id` (UUID PK), `user_id` (UUID FK -> `users.id` ON DELETE CASCADE, unique), `registration_number` (unique, 12+ chars), `date_of_birth_encrypted` (AES-256-GCM ciphertext), `institution`, `department`, `regulation`, `monitoring_enabled`, `monitoring_status` (enum/check), `created_at`, `updated_at`.
3. **`monitoring_jobs`**: `id`, `student_profile_id` (FK), `status`, `last_checked_at`, `next_check_at`, `last_success_at`, `failure_reason`, `created_at`.
4. **`publication_events`**: `id`, `source`, `event_type`, `exam_session`, `content_hash` (unique per source+event), `detected_at`, `verification_status`, `evidence_metadata` (JSONB).
5. **`examination_sessions`**: `id`, `name`, `semester`, `publication_event_id` (FK), unique `(name, semester)`.
6. **`student_results`**: `id`, `student_profile_id` (FK), `examination_session_id` (FK), `semester`, `result_status`, `source_url`, `retrieved_at`, `verified_at`, unique `(student_profile_id, examination_session_id, semester)`.
7. **`subject_results`**: `id`, `student_result_id` (FK ON DELETE CASCADE), `subject_code`, `subject_name`, `grade`, `result_status`, unique `(student_result_id, subject_code)`.
8. **`notifications`**: `id`, `user_id` (FK), `type`, `title`, `message`, `idempotency_key` (unique), `read_at`, `created_at`.
9. **`push_subscriptions`**: `id`, `user_id` (FK), `endpoint` (unique), `p256dh`, `auth`, `created_at`.
10. **`portal_sessions`**: `id`, `student_profile_id` (FK, unique), `encrypted_cookies`, `expires_at`, `status`, `updated_at`.
11. **`automation_logs`**: `id`, `student_profile_id` (FK), `job_type`, `status`, `message`, `timestamp`.
12. **`audit_logs`**: `id`, `user_id` (FK), `action`, `resource_type`, `resource_id`, `created_at`.

---

## 3. Row Level Security (RLS)

- RLS is enabled on all user-facing tables (`users`, `student_profiles`, `monitoring_jobs`, `student_results`, `subject_results`, `notifications`, `push_subscriptions`, `portal_sessions`, `automation_logs`).
- Students can only `SELECT` / `UPDATE` / `DELETE` rows where `user_id = auth.uid()` (or via `student_profile_id` owned by `auth.uid()`).
- Administrators **do not** have access to `date_of_birth_encrypted` or `portal_sessions.encrypted_cookies` via API endpoints; admin views only query aggregate counts and redacted operational metadata.
