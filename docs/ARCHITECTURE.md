# ResultPulse System Architecture

**Owner:** StormForge Technologies  
**Product:** ResultPulse — *Your Results. Before the Crowd.*

---

## 1. High-Level Topology

ResultPulse is built as a modular TypeScript monorepo with decoupled web, API, and persistent background worker processes:

```text
[ Student Browser / PWA ]
         |
         | HTTPS (Next.js App Router + Service Worker)
         v
[ apps/web (Vercel) ]  <--->  [ Supabase Auth (JWT + Email Verification) ]
         |
         | Authenticated REST API (Bearer JWT)
         v
[ apps/api (Node.js / Express) ]  <--->  [ PostgreSQL (Supabase + RLS) ]
         |                                         ^
         | Enqueue Jobs                            | Persist Results & State
         v                                         |
[ Redis / BullMQ ]  <--->  [ apps/worker (Playwright + Cheerio) ]
                                 |
                                 +--> Publication Watcher (aucoe.annauniv.edu)
                                 +--> Portal Adapter (coe.annauniv.edu/home/)
                                 +--> Result Validator & Storage
                                 +--> Resend Email + Web Push + In-App
```

---

## 2. Core Modules

### A. Web Application (`apps/web`)
- **Landing Page (`/`):** Brand identity, how it works, architecture overview, security/privacy, FAQ, and StormForge Technologies footer.
- **Registration (`/register`):** Full name, 12-digit Anna University registration number, Date of Birth, email, mobile number, and explicit monitoring consent.
- **Login (`/login`):** Supabase Auth sign-in with email verification enforcement.
- **Activation (`/activate`):** Dedicated "READY TO AUTOMATE" activation step that invokes `POST /api/monitoring/activate`, persists consent & monitoring profile, and schedules initial monitoring state.
- **Student Dashboard (`/dashboard`):** Live monitoring state, last checked / next check timestamps, latest examination session, semester & subject counts, recent activity log, notification count, and guided Verification Handoff banner when `CAPTCHA_ACTION_REQUIRED` or `AUTHENTICATION_REQUIRED` is active.
- **My Results (`/results`):** Examination-session and semester selectors, structured subject table (Subject Code, Subject Name, Grade, Result Status), retrieval timestamp, and downloadable JSON/CSV/printable summary.
- **Notifications (`/notifications`):** In-app notification center + Web Push subscription manager.
- **Settings (`/settings`):** Student profile, monitoring pause/resume, notification preferences, privacy controls, and full account deletion.
- **Admin Dashboard (`/admin`):** Role-gated operational overview: total students, active monitoring profiles, publication status, worker health, BullMQ queue depths, retrieval success/failure counts, and redacted system logs.

### B. Backend REST API (`apps/api`)
- Express + TypeScript service with `helmet`, `cors`, `express-rate-limit`, Zod request validation, and Supabase JWT verification.
- Never exposes `SUPABASE_SERVICE_ROLE_KEY`, DOB plaintexts, or portal session cookies to clients.

### C. Background Automation Engine (`apps/worker`)
Four dedicated BullMQ queues:
1. `publication-monitoring`: Central watcher polling `aucoe.annauniv.edu` at configurable intervals (default 10 minutes), hashing announcement content, detecting new result publications, and verifying `coe.annauniv.edu/home/` availability before fanning out student acquisition jobs.
2. `student-acquisition`: Processes individual student profiles when a publication is confirmed. Uses `AffiliatedCollegePortalAdapter` and `PortalSessionManager`. If no valid encrypted session exists or CAPTCHA is required, transitions cleanly to `CAPTCHA_ACTION_REQUIRED` and triggers a notification.
3. `result-validation`: Parses acquired HTML via `ResultHTMLExtractor` (Cheerio), validates registration number match, completeness, and duplicate prevention, and stores verified records in PostgreSQL.
4. `notification-delivery`: Idempotent delivery across Resend Email, Web Push (`web-push`), and PostgreSQL `notifications`.

---

## 3. Automation State Machine

Every student profile tracks its exact lifecycle state in `student_profiles.monitoring_status` and logs transitions in `automation_logs`:

```text
NOT_REGISTERED -> REGISTERED -> CONSENT_CONFIRMED -> AUTOMATION_ACTIVATING -> MONITORING_ACTIVE
  -> PUBLICATION_DETECTED -> RESULT_AVAILABILITY_CONFIRMED -> ACQUISITION_QUEUED
  -> AUTHENTICATION_VALIDATED -> RESULT_EXTRACTED -> RESULT_VERIFIED -> RESULT_STORED -> NOTIFICATION_SENT
```

Failure & recovery states:
- `AUTHENTICATION_REQUIRED`
- `CAPTCHA_ACTION_REQUIRED`
- `PORTAL_UNAVAILABLE`
- `EXTRACTION_FAILED`
- `VALIDATION_FAILED`
- `RETRY_SCHEDULED`
- `MONITORING_PAUSED`
