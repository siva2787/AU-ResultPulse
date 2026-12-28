# ResultPulse — *Your Results. Before the Crowd.*

**Owner:** StormForge Technologies  
**Target:** Anna University Affiliated-College Students (`coe.annauniv.edu/home/` & `aucoe.annauniv.edu`)

ResultPulse is an automated semester examination result monitoring, authorized acquisition, HTML extraction, and instant notification platform built with Next.js, Express, BullMQ, Playwright, Cheerio, and Supabase PostgreSQL.

---

## Key Capabilities

1. **Central Publication Monitoring (`apps/worker`):** Polls `https://aucoe.annauniv.edu/` at respectful configurable intervals, detects new result publication announcements via SHA-256 content hashing, and verifies `https://coe.annauniv.edu/home/` availability before queueing student jobs.
2. **Modular Portal Integration (`packages/portal-adapters`):** Isolates Anna University COE portal logic. Strictly respects CAPTCHA and `robots.txt` controls—using AES-256-GCM encrypted session reuse when valid and guiding students through a secure Verification Handoff (`CAPTCHA_ACTION_REQUIRED`) when fresh verification is needed.
3. **Structured HTML Extraction & Validation (`packages/result-parser`):** Uses Cheerio to parse structured result tables, normalize whitespace, preserve original grades, prevent duplicate subject rows, and verify registration-number matching.
4. **PostgreSQL + RLS Persistence (`supabase/migrations/001_initial_schema.sql`):** Encrypts Dates of Birth and portal sessions at rest, enforces Row Level Security, and maintains full audit and automation logs.
5. **Multi-Channel Notifications:** Idempotent in-app notifications, Resend transactional emails, and VAPID Web Push (`public/sw.js`).

---

## Documentation

- [Portal Research](docs/PORTAL_RESEARCH.md)
- [Open-Source Research](docs/OPEN_SOURCE_RESEARCH.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE.md)
- [Security Architecture](docs/SECURITY.md)
- [Deployment Guide](docs/DEPLOYMENT.md)

---

## Local Development

```bash
# 1. Configure environment variables
cp .env.example .env

# 2. Start Redis & local PostgreSQL (optional if using Supabase)
docker-compose up -d

# 3. Install dependencies
npm install

# 4. Run unit & integration tests
npm test

# 5. Build all workspaces
npm run build

# 6. Start web, API, and worker services
npm run dev
```
