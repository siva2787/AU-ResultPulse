# ResultPulse Deployment Guide

**Owner:** StormForge Technologies

---

## 1. Recommended Production Topology

| Component | Platform | Notes |
| --- | --- | --- |
| **Web Frontend** (`apps/web`) | **Vercel** | Root directory: `apps/web`. Next.js App Router + Service Worker (`public/sw.js`). |
| **REST API** (`apps/api`) | **Railway / Render** | Persistent Node.js service. Exposes `/health` and `/api/*`. |
| **Background Worker** (`apps/worker`) | **Railway / Render** | Persistent Node.js + Playwright container. Runs BullMQ workers and exposes `/health`. |
| **Database & Auth** | **Supabase** | PostgreSQL + Supabase Auth + RLS (`supabase/migrations/001_initial_schema.sql`). |
| **Redis** | **Redis Cloud / Upstash** | BullMQ backing store (`REDIS_URL`). |
| **Email** | **Resend** | Transactional result & verification notifications (`RESEND_API_KEY`). |
| **Error Monitoring** | **Sentry** | `SENTRY_DSN` configured across web, API, and worker. |

---

## 2. Local Development

1. Copy `.env.example` to `.env` and fill in your Supabase, Redis, Resend, and VAPID credentials.
2. Start Redis (and optionally local Postgres) via `docker-compose up -d`.
3. Apply SQL migrations in `supabase/migrations/001_initial_schema.sql` to your Supabase project.
4. Install dependencies:
   ```bash
   npm install
   ```
5. Run tests:
   ```bash
   npm test
   ```
6. Start all services in development:
   ```bash
   npm run dev
   ```
