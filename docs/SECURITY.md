# ResultPulse Security Architecture

**Owner:** StormForge Technologies

---

## 1. Data Protection & Encryption

- **DOB & Portal Session Encryption:** Student Dates of Birth (`date_of_birth_encrypted`) and reusable portal session cookies (`portal_sessions.encrypted_cookies`) are encrypted at rest in PostgreSQL using **AES-256-GCM** (`packages/shared/src/crypto.ts`) with a 32-byte `ENCRYPTION_KEY` environment secret, per-record random 12-byte IV, and authentication tag verification.
- **No Plaintext Secrets:** DOBs, session cookies, CAPTCHA inputs, and API keys are never stored in plaintext, never returned in API responses, and never written to application logs.
- **Log Redaction:** `packages/shared/src/logger.ts` automatically redacts sensitive keys (`dob`, `dateOfBirth`, `password`, `cookies`, `token`, `captcha`, `security_code_student`, `authorization`).

## 2. Authentication & Authorization

- **Supabase Auth:** Handles user registration, email verification, and JWT issuance.
- **Server-Side Verification:** `apps/api` validates every protected request using Supabase JWT verification (`Authorization: Bearer <token>`), deriving `userId` strictly from the verified token—never from client-supplied IDs.
- **Row Level Security (RLS):** PostgreSQL RLS enforces tenant isolation at the database layer.
- **Admin Isolation:** Admin routes require `role === 'admin'` and explicitly exclude `date_of_birth_encrypted` and `portal_sessions`.

## 3. Portal Compliance & Anti-Abuse

- **No CAPTCHA Bypass:** ResultPulse never attempts to crack, OCR-bypass, or circumvent `coe.annauniv.edu` CAPTCHA or `robots.txt` rules. Students complete authorized verification via the guided handoff (`CAPTCHA_ACTION_REQUIRED`).
- **Rate Limiting:** `express-rate-limit` protects API endpoints, and BullMQ concurrency + configurable polling intervals prevent excessive requests to university servers.
- **Security Headers:** `helmet` (API) and Next.js security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`).
