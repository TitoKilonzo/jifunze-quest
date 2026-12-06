# Deployment Guide — Jifunze Quest

This document covers deployment setup, environment configuration, verification, and issues resolved for both the **Backend (`apps/api`)** and **Frontend (`apps/web`)**.

- **Live Deployed App (Frontend + API):** [https://jifunze-quest.onrender.com](https://jifunze-quest.onrender.com)
- **Live API Health Endpoint:** [https://jifunze-quest.onrender.com/api/v1/health](https://jifunze-quest.onrender.com/api/v1/health)

---

## 1. Deployment Architecture

Jifunze Quest supports two production layouts:

| Layout | Backend (`apps/api`) | Frontend (`apps/web`) | `TRUST_PROXY` | Notes |
|---|---|---|---|---|
| **A. Render Single Service (Active Production)** | Render Web Service (`render.yaml`) + Render PostgreSQL 16 | Built static bundle (`apps/web/dist`) served by Express from the same origin | `1` | First-party session cookies, zero cross-origin cookie issues, single deploy artifact |
| **B. Split Frontend + Backend (Optional)** | Render Web Service (`render.yaml`) | Vercel (`apps/web`, configured in `apps/web/vercel.json`) proxying `/api/*` to `https://jifunze-quest.onrender.com/api/:path*` | `2` (verify via smoke check) | Requires `WEB_ORIGIN` to include the Vercel HTTPS origin |

---

## 2. Build & Start Steps

### Unified Production Build (Render `render.yaml`)

1. **Build command (Frontend + Prisma Client):**
   ```bash
   npm ci && npm run db:generate && npm run build --workspace=apps/web
   ```
   - Generates Prisma Client (`@prisma/client`) from `prisma/schema.prisma`.
   - Compiles TypeScript and builds the Vite React SPA into `apps/web/dist`.

2. **Start command (Database Migrations + API Server):**
   ```bash
   npm run db:migrate && npm run start --workspace=apps/api
   ```
   - Applies pending PostgreSQL migrations via `npx prisma migrate deploy`.
   - Starts the Express 5 API server (`apps/api/src/server.ts` via `tsx`) which serves `/api/v1/*` and the built `apps/web/dist` frontend on `$PORT`.

### Split Vercel Frontend (`apps/web`) Setup

If deploying `apps/web` separately on Vercel:
1. Set Root Directory to `apps/web` (with workspace packages enabled).
2. `apps/web/vercel.json` rewrites `/api/:path*` to `https://jifunze-quest.onrender.com/api/:path*` and falls back SPA routes to `/index.html`.
3. Add the Vercel `https://...` origin to `WEB_ORIGIN` on the Render API service.

---

## 3. Environment Variables (`apps/api` & `apps/web`)

| Variable | Example / Production Value | Purpose |
|---|---|---|
| `NODE_ENV` | `production` | Enables production security settings and blocks `db:seed` demo credentials from running on real DBs |
| `PORT` | `3000` (or host-assigned `$PORT`) | HTTP port Express listens on |
| `DATABASE_URL` | `postgresql://...` | PostgreSQL 16 connection string (from Render DB). If omitted locally, API uses an in-memory mock store |
| `DB_POOL_MAX` | `10` | PostgreSQL connection pool size |
| `WEB_ORIGIN` | `https://jifunze-quest.onrender.com` | Comma-separated allowed HTTPS origins for CORS and CSRF origin verification |
| `TRUST_PROXY` | `1` | Number of reverse proxy hops so `req.ip`, rate limiting, and `req.protocol` work accurately |
| `AI_TUTOR_ENABLED` | `true` (demo) / `false` (strict default) | Toggles learner-facing AI Tutor widget and endpoint |
| `AI_ROUTE_TUTOR` | `mock` or `a,mock` | Provider fallback order for Learner AI Tutor and Teacher AI Assistant |
| `AI_ROUTE_GENERATION` | `mock` or `a,mock` | Provider fallback order for Admin question drafts and lesson summaries |
| `AI_DAILY_LIMIT_PER_USER` | `20` | Hard daily AI request cap per user |
| `AI_DAILY_LIMIT_PLATFORM` | `500` | Hard daily AI request cap platform-wide |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | Enables password-reset emails and contact form forwarding |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Optional | Enables presigned private media uploads in Admin Media Library |

---

## 4. Database Initialization & Smoke Verification

### Production Bootstrap (`db:bootstrap`)
Creates reference data (4 roles, levels, badges) and a single bootstrap administrator requiring a password change on first login:
```bash
DATABASE_URL="<postgres-url>" BOOTSTRAP_ADMIN_EMAIL="admin@school.example" \
BOOTSTRAP_ADMIN_NAME="School Admin" BOOTSTRAP_ADMIN_PASSWORD="<12+-char-password>" \
npm run db:bootstrap
```

### Isolated Demo Seed (`render.demo.yaml`)
`npm run db:seed` intentionally refuses to run when `NODE_ENV=production`. To seed an isolated demo/staging database, run from a secure local shell with `NODE_ENV=development` against the staging external `DATABASE_URL`:
```bash
NODE_ENV=development DATABASE_URL="<staging-external-url>" SEED_PASSWORD="<strong-password>" npm run db:seed
```

### Live Smoke Verification
```bash
npm run staging:smoke -- https://jifunze-quest.onrender.com --expect-ip <your-public-ip>
```
Checks `/api/v1/health`, role sign-in, curriculum API, and `/api/v1/admin/diagnostics/request-ip` proxy validation.

---

## 5. Deployment & Runtime Issues Resolved

| Issue Encountered | Root Cause | Resolution Applied |
|---|---|---|
| **`prisma generate` failed during container/CI builds without `DATABASE_URL`** | `prisma.config.ts` used Prisma's strict `env("DATABASE_URL")` helper, crashing build steps before runtime DB injection | Updated `prisma.config.ts` to read `process.env.DATABASE_URL ?? ""` so client generation succeeds cleanly during builds (`npm run build`) |
| **Session cookies & CSRF origin rejections behind HTTPS proxies / iframes** | Reverse proxies terminate TLS and forward `x-forwarded-host` / `x-forwarded-proto`; strict `SameSite=Lax` and literal `Host` checks rejected proxied requests | Updated `apps/api/src/middleware/auth.ts` (`checkOrigin` honoring `x-forwarded-host`), `auth.routes.ts` (`getCookieOptions` setting `SameSite=None; Secure` for HTTPS proxies), and `app.ts` CSP `frame-ancestors` |
| **Container port mismatch (`8080` vs `3000`)** | Hosted container environment injected `PORT=8080` while dev scripts expected port `3000` | Explicit `PORT=3000` in root `dev` script while honoring host `$PORT` in production (`apps/api/src/config/env.ts`) |
| **Rate-limit IP collapsing behind Render/Cloudflare proxy** | Express read the load balancer IP instead of client IP when `trust proxy` was `0` | Added `TRUST_PROXY` validation and `/admin/diagnostics/request-ip` smoke check in `scripts/staging-smoke.mjs` |
| **Package manager lockfile mismatch (`bun.lock` vs `npm`)** | Repo initially mixed Bun and npm commands causing CI/Render `npm ci` errors | Standardized all root/workspace scripts and `render.yaml` on `npm` workspaces and removed stale `bun.lock` |
| **Demo preview without live PostgreSQL** | Environments lacking PostgreSQL crashed on startup or returned 500s on nested Prisma queries | Implemented a full relational in-memory mock Prisma client (`apps/api/src/infrastructure/database/prisma.ts`) seeded with demo accounts, consents, and Grade 1 curriculum when `DATABASE_URL` is unset |

For full staging/rollback checklists and backup-restore drill procedures (`scripts/db-backup-restore.sh`), see [`docs/deployment/DEPLOYMENT.md`](./docs/deployment/DEPLOYMENT.md).
