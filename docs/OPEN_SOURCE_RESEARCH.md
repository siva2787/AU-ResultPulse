# Open-Source Research & Dependency Evaluation

> **Research Date:** 2026-12-28  
> **Conducted By:** StormForge Technologies — ResultPulse Engineering

---

## 1. Core Repositories Evaluated

| Category | Repository / Package | License | Compatibility & Usage in ResultPulse |
| --- | --- | --- | --- |
| **Browser Automation** | [`microsoft/playwright`](https://github.com/microsoft/playwright) (`playwright`) | **Apache-2.0** | Used in `packages/portal-adapters` and `apps/worker` for authorized browser session handling, portal availability checks, and E2E testing (`@playwright/test`). |
| **HTML Extraction** | [`cheeriojs/cheerio`](https://github.com/cheeriojs/cheerio) (`cheerio`) | **MIT** | Used in `packages/result-parser` to parse COE result-page HTML tables into typed, validated subject records. |
| **Background Queues** | [`taskforcesh/bullmq`](https://github.com/taskforcesh/bullmq) (`bullmq` + `ioredis`) | **MIT** (Core) | Used in `apps/worker` and `apps/api` for `publication-monitoring`, `student-acquisition`, `result-validation`, and `notification-delivery` queues with retries, backoff, and concurrency limits. |
| **Web Foundation** | [`nextjs/saas-starter`](https://github.com/nextjs/saas-starter) | **MIT** | Evaluated for Next.js App Router, TypeScript, Tailwind CSS, and SaaS dashboard/auth layout patterns. Adapted cleanly into `apps/web` without blindly copying unrelated billing boilerplate. |

---

## 2. Supporting Open-Source Stack

| Domain | Selected Package(s) | License | Rationale |
| --- | --- | --- | --- |
| **Auth & Database** | `@supabase/supabase-js`, `@supabase/ssr`, `pg` | **MIT** / **PostgreSQL** | Native Supabase Auth (email verification, secure HTTP-only cookies) + PostgreSQL with Row Level Security (RLS) and SQL migrations. |
| **Validation** | `zod`, `react-hook-form`, `@hookform/resolvers` | **MIT** | Shared runtime + static TypeScript schemas in `packages/validation` across frontend forms, API routes, and HTML extraction validation. |
| **UI Components & Icons** | `tailwindcss`, `lucide-react`, `recharts`, `clsx`, `tailwind-merge` | **MIT** | Clean, accessible UI primitives following shadcn/ui conventions with our custom Midnight Black / Warm Ivory / Metallic Gold ResultPulse theme. |
| **Backend API** | `express` (or `fastify`) / `helmet` / `express-rate-limit` | **MIT** | Dedicated Node.js REST API service (`apps/api`) decoupled from Next.js serverless functions so BullMQ and Playwright workers run persistently. |
| **Email Delivery** | `resend` | **MIT** | Transactional email notifications via Resend API with idempotency keys. |
| **Web Push** | `web-push` | **MIT** | VAPID-signed Web Push delivery + service worker (`public/sw.js`) with expired subscription cleanup (`410 Gone`). |
| **Monitoring & Logging** | `@sentry/nextjs`, `@sentry/node`, `pino` | **MIT** | Structured JSON logging (with PII/secret redaction) and Sentry error tracking across web, API, and workers. |
| **Testing** | `vitest`, `@playwright/test` | **MIT** / **Apache-2.0** | Fast TypeScript unit/integration tests (`vitest`) and full-stack browser E2E tests (`@playwright/test`). |

---

## 3. Security & License Compliance Notes

- All selected dependencies use permissive open-source licenses (**MIT**, **Apache-2.0**, **BSD**, **PostgreSQL**).
- Commercial add-ons (e.g., BullMQ Pro) are **not** used; only the MIT-licensed core `bullmq` package is used.
- No GPL/AGPL dependencies are introduced in proprietary application code.
- All sensitive secrets (`RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY`, `VAPID_PRIVATE_KEY`, `REDIS_URL`) are injected via environment variables and excluded from version control.
