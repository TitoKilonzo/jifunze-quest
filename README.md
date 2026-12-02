# Jifunze Quest

**Learn. Play. Discover. Grow.** A web-first, gamified CBC learning platform for Grades 1-9.

This is the **working skeleton**: one complete learner journey (Release 1) on a real PostgreSQL database, with marked starting points for the rest.

> The lesson content is **demo content, not verified against official KICD curriculum designs**. Do not use the system with real children yet. See "Before real use".

## Quick start

You need Node 22+, pnpm 10 (`corepack enable`), and PostgreSQL 16 (Docker, or installed locally). The first install and Prisma commands need internet access.

```bash
docker compose up -d          # or create the same database in a local PostgreSQL
cp .env.example .env          # Windows PowerShell: copy .env.example .env
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev                      # web http://localhost:5173 , API http://localhost:4000
```

### Demo accounts (development only)

Password for all: `ChangeMe!123` (set `SEED_PASSWORD` before seeding to change it).

| Email | Role |
|---|---|
| admin@jifunze.test | Administrator |
| teacher@jifunze.test | Teacher of Grade 1 Blue |
| learner@jifunze.test | Grade 1 learner |
| parent@jifunze.test | Parent of that learner |

### Public pages (no sign-in)

| Page | Visitors can |
|---|---|
| `/home` | Choose a grade and subject, try a sample practice question, pick a role to see what works now and what comes later |
| `/about` | Read how learning works, safety status and expandable common questions |
| `/contact` | Choose role and topic, then copy a message |

The pages are linked through the header dropdowns (**Explore**, **About**), page links and the footer. To let Contact open the visitor's email app, set `VITE_CONTACT_EMAIL` in `.env` to an address your team agrees to publish, then restart `pnpm dev` (on Vercel, add the same variable and redeploy). The site itself does not send messages (JQ-710).

### Demonstration script

1. **Admin:** open Curriculum. The demo version is published (the seed uses the same import and publish code as this screen). To show an import, change `version` in a copy of `prisma/seed/content/grade1-demo.json`, import it, and publish. Do this **after** the learner steps.
2. **Learner:** Dashboard > Environmental Activities > Cleaning My Body. Do the matching activity and the quiz.
3. See the score, XP and badges, then open **Progress**.
4. **Teacher:** open the learner to see the results.
5. **Parent:** open the child to see progress.

Mastery shows "Not enough evidence yet" on purpose: it needs at least 3 separate pieces of evidence.

## What works and what does not

| Area | Works now | Still to build |
|---|---|---|
| Sign-in and access | Argon2id, HTTP-only cookie sessions, CSRF, origin check, role and ownership checks, login rate limit | Registration, password reset, user management, learners without email |
| Curriculum | Validated JSON import, draft/publish/archive, Grades 1-9 structure | Editing UI, per-lesson approval, competencies and values, verified content |
| Learning | Matching, multiple choice, true/false, saved progress | Ordering, image, audio, media storage |
| Assessment | Server scoring, retake limit, duplicate-safe submit | Teacher-reviewed evidence, retake settings |
| Gamification | Once-only XP, levels, 2 badges, evidence-based mastery | Quests, challenges, leaderboard |
| AI | Provider interface, fallback, 3 configurable slots, **mock** tutor, question drafts and review (API only) | **No real AI vendor is connected.** Moderation, summaries, teacher assistant, publishing approved drafts, review screen |
| Portals | Basic learner, teacher, parent, admin screens | Assignments, reports, analytics, notifications |

Unfinished API routes that have been stubbed return `501` with a ticket ID. Unfinished screens show the ticket and owner. Not every backlog item has a stub.

## Commands

| Command | Does |
|---|---|
| `pnpm dev` | Run web and API |
| `pnpm lint` / `pnpm typecheck` | Code checks |
| `pnpm db:bootstrap` | Reference data and the first administrator, without demo data. Needs `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_PASSWORD` (see `docs/deployment/DEPLOYMENT.md`) |
| `pnpm test` | Unit and integration tests. Needs a migrated, seeded **development** database; it adds test users to it |
| `pnpm test:e2e` | Browser test. Needs a **freshly** migrated and seeded database. First run: `pnpm exec playwright install chromium`. Set `E2E_BASE_URL` to test a deployed site instead |
| `pnpm build` | Production build of the web app |
| `pnpm staging:smoke <url>` | HTTP checks against a deployed site (see `docs/deployment/DEPLOYMENT.md`) |
| `pnpm db:migrate:dev --name x` | Create a migration after editing the schema |

> **Migration warning:** the first migration has a hand-written partial index, `assessment_attempts_one_open`. Read every new migration before committing it and remove any `DROP INDEX` for it. A test checks that it exists.

## Layout

```text
apps/api        Express + TypeScript (src/modules/<domain>)
apps/web        React + TypeScript + Tailwind
packages/       shared-types, validation (Zod)
prisma/         the only schema, migrations, seed and demo content
e2e/            Playwright
scripts/        Node scripts (staging smoke test, GitHub issue import)
docs/           architecture, API, database, security, ADRs, backlog, team allocation, status
```

The blueprint's `ui`, `eslint-config` and `tsconfig` packages are not created yet: lint and TypeScript settings are single root files, and shared UI is ticket JQ-112.

## How this skeleton was checked (updated 30 Nov 2026)

- Typecheck, lint and web build passed.
- 25 unit and integration tests passed against PostgreSQL 16, including five simultaneous submissions (one result, one XP award).
- 3 Playwright tests passed (learner journey, public pages and phone menu). A separate scripted browser run covered learner, teacher, parent, and admin import and publish.
- `pnpm audit` found no critical advisories. 2 high ones remain in packages used by the Prisma CLI (`deepmerge-ts`, `effect`); recheck regularly.
- **Not run:** `pnpm db:migrate` and the standard `pnpm db:generate` download. The build environment blocked Prisma's engine downloads, so the client was generated with Prisma's WebAssembly tooling and the migration SQL was applied with `psql`. **Run the quick start once on a team laptop first.**
- **Not run:** the GitHub Actions workflow, Docker Compose, Render and Vercel config, and any live AI provider.

If `pnpm db:migrate` reports that tables already exist, you are reusing a database set up another way. Start from an empty one.

## Before real use

At minimum: every P0 ticket in `docs/BACKLOG.md`, especially JQ-209 (verified content), JQ-610 and JQ-612 (AI safety and privacy), JQ-805 (child data protection) and JQ-110 (production setup: use `pnpm db:bootstrap`; the demo seed refuses to run in production).

## Team

Start with `CONTRIBUTING.md`, `docs/TEAM_ALLOCATION.md` and `docs/BACKLOG.md`.
