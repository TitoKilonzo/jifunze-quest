# Jifunze Quest

**Learn. Play. Discover. Grow.** A web-first, gamified CBC learning platform for Grades 1-9.

## Quick start

You need Node 22.12+ and PostgreSQL 16 (Docker, or installed locally).

```bash
docker compose up -d          # or create the same database in a local PostgreSQL
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev                   # serves built web app + API at http://localhost:3000
```

Upgrade status is tracked in [docs/UPGRADE_CHECKLIST.md](./docs/UPGRADE_CHECKLIST.md). Copy `.env.example` to `.env` first.

Create an ignored `.env` in the repository root with `DATABASE_URL` matching your local PostgreSQL server. The Docker Compose default is `postgresql://jq:jq_local_dev@127.0.0.1:5432/jifunze_quest`; change it if your local server uses different credentials.

### Demo accounts (development only)

Password for all: `Jifunze@123` (set `SEED_PASSWORD` in `.env` before seeding to change it). These shared demo credentials are for isolated development/demo environments only; never use them with real learner data or on a public production system. 

For a separate hosted demonstration app and disposable database, follow the [hosted demo setup](./docs/deployment/DEPLOYMENT.md#4c-hosted-public-demo).

| Email / School ID | Role |
|---|---|
| `admin@jifunze.ac.ke` | Administrator |
| `teacher@jifunze.ac.ke` | Teacher of Grade 1 Blue |
| `learner@jifunze.ac.ke` / `JQ-G1-001` | Grade 1 learner |
| `parent@jifunze.ac.ke` | Parent of that learner |

### Public pages (no sign-in)

| Page | Visitors can |
|---|---|
| `/home` | Choose a grade and subject, try a sample practice question, pick a role to see how the platform works |
| `/about` | Read how learning works, safety status, and expandable common questions |
| `/contact` | Submit a rate-limited, spam-protected contact message (stored with 90-day automatic retention) or copy it |

## What works and what remains

| Area | Implemented | Pending / External |
|---|---|---|
| Sign-in & access | Argon2id, HTTP-only sessions, CSRF, origin check, role & ownership checks, adult registration, password reset, school-ID learner sign-in, admin user creation/search/PII erasure | Lockout policy & penetration review |
| Curriculum | Validated JSON import, draft/publish/archive, Grades 1-9 structure, cross-version `stableKey` activity identity | Competencies/values editor, per-lesson approval UI, verified KICD Grade 1 content, DB-level immutability |
| Learning & assessment | Multiple choice, matching, ordering, image & audio questions, private S3 media uploads, server scoring, retake grants, practical evidence, duplicate-safe submit | Practice mode (`JQ-310`), offline PWA plan |
| Gamification & mastery | Cross-version deduplicated XP, levels, rule-driven badges, quests, classroom challenges, opt-in pseudonymous leaderboard, 3+ evidence mastery rules; activity results announce newly earned badges, completed quests, and class challenges | Live teacher sign-off on mastery rules (`JQ-507`) |
| AI | Provider interface, fallback, 3 configurable slots, **mock** tutor, question drafts, lesson summaries, daily usage limits | External AI vendor selection, safety & legal DPO sign-off (`JQ-605`, `JQ-610`, `JQ-612`) |
| Portals & governance | Learner, Teacher, Parent (consent & erasure requests), and Admin workspaces; assignments, class reports, notifications, content moderation, contact inbox, retention purge | Platform analytics (`JQ-707`), staging deploy (`JQ-801`), backup restore drill (`JQ-807`), UAT walkthrough (`JQ-808`), Kenya DPA legal sign-off (`JQ-805`), ADR team sign-off (`JQ-809`) |

Notification sources and delivery channels are documented in [docs/NOTIFICATIONS.md](./docs/NOTIFICATIONS.md).

Unfinished API routes that have been stubbed return `501` with a ticket ID. Unfinished screens show the ticket and owner.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Run web and API on port 3000 |
| `npm run lint` / `npm run typecheck` | Code checks |
| `npm run db:bootstrap` | Reference data and the first administrator, without demo data. Needs `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_PASSWORD` (see `docs/deployment/DEPLOYMENT.md`) |
| `npm test` | Unit and integration tests. DB integration tests require a migrated, seeded development database |
| `npm run test:e2e` | Playwright browser suite (`npx playwright install chromium` first; set `E2E_BASE_URL` for deployed sites) |
| `npm run build` | Generate Prisma client, build `apps/web`, and typecheck `apps/api` |
| `npm run staging:smoke <url>` | HTTP checks against a deployed site (see `docs/deployment/DEPLOYMENT.md`) |
| `npm run db:migrate:dev --name x` | Create a migration after editing the schema |

> **Migration warning:** the first migration has a hand-written partial index, `assessment_attempts_one_open`. Read every new migration before committing it and remove any `DROP INDEX` for it.

## Layout

```text
apps/api        Express + TypeScript (src/modules/<domain>)
apps/web        React + TypeScript + Tailwind
packages/       shared-types, validation (Zod), ui
prisma/         the only schema, migrations, seed and demo content
e2e/            Playwright
scripts/        Node scripts (staging smoke test, backup restore drill, GitHub issue import)
docs/           architecture, API, database, security, ADRs, backlog, reviews, status
```

## Before real use

Review and close the open P0 operational and legal items in `docs/BACKLOG.md`, including `JQ-209` (verified curriculum content), `JQ-610` & `JQ-612` (AI safety & data-protection sign-off), `JQ-805` (Kenya DPA 2019 legal sign-off on `docs/security/CHILD_DATA_PROTECTION_DPIA.md`), `JQ-807` (backup/restore drill), `JQ-808` (live teacher UAT), and `JQ-110` (`npm run db:bootstrap`; the demo seed refuses to run in production).

## Team

Start with `CONTRIBUTING.md`, `docs/TEAM_ALLOCATION.md`, and `docs/BACKLOG.md`.
