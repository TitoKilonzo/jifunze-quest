# CLAUDE.md: Engineering contract for DELMUS (Jifunze Quest)

Read this first every session. Sources: `docs/TEAM_ALLOCATION.md`, `CONTRIBUTORS.md`, `CONTRIBUTING.md`, `docs/PROJECT_STATUS.md`, `docs/BACKLOG.md`, `docs/backlog.csv`, `docs/architecture/ARCHITECTURE.md`, `docs/security/SECURITY.md`, `docs/adr/ADR-001..010`. If this file and those docs disagree, the docs win; tell DELMUS and fix this file.

## 1. Contributor profile and ownership

- **Who:** Delmus Ogora (GitHub `@DELMUS1M`), team slot **M1**, role **Lead** (`docs/TEAM_ALLOCATION.md`).
- **Lead owns:** architecture, schema and migration reviews, security and release standards, PR review. Modules: `apps/api/src/shared/*` and `apps/api/src/middleware/*`.
- **Lead does NOT own any feature module or test suite.** Tests, `.github`, deployment and analytics belong to QA & DevOps (M4); I only build the tickets below.
- **Default reviewer of my PRs:** M3 (Tito). I review everyone else's PRs, all migrations, API contract changes and security-sensitive code.
- **My tickets (M1, 11):** JQ-107, JQ-110, JQ-211, JQ-507, JQ-509, JQ-612, JQ-710, JQ-801, JQ-805, JQ-808, JQ-809.
- **Pairing:** Tito on JQ-105; Eugine on JQ-209 and JQ-211; Wanjiku on JQ-610 and JQ-612. Migrations, auth and children's data need review from **both** Delmus and Tito.
- **Files my tickets touch (owned by others; confirm before editing):**
  - JQ-107: `apps/api/src/modules/users/*` (Backend, M3)
  - JQ-211: `curriculum`, `assessments`, `gamification` services, `prisma/schema.prisma` (Curriculum M4 / AI & Gamification M5)
  - JQ-507: `apps/api/src/modules/progress/mastery.ts` (M5)
  - JQ-509: `modules/learning/learner.routes.ts`, `modules/gamification/*` (M5)
  - JQ-801: `render.yaml`, `apps/web/vercel.json`, `docs/deployment/DEPLOYMENT.md` (QA & DevOps, M4)
  - JQ-710: `apps/web/src/features/public/Contact.tsx` (Frontend, M2) plus a new API route
- **Out-of-scope. Do not modify without confirmation from DELMUS (who confirms with the owner):**
  - **Frontend (M2 Solomon):** all of `apps/web/src/**` (features, components, layouts, styles).
  - **Backend (M3 Tito):** `auth`, `users`, `schools`, `notifications`, `media`, `reports` modules, `infrastructure/{storage,email}`.
  - **Curriculum (M4 Eugine):** `curriculum`, `learning`, `assessments` modules, `prisma/seed/content/*`.
  - **AI & Gamification (M5 Wanjiku):** `ai`, `gamification`, `progress` modules, `infrastructure/ai-providers/*`.
  - **QA & DevOps (M4 Eugine):** `apps/api/tests/*`, `e2e/*`, `.github/*`, `analytics` module.
  - Exception: tests for my own tickets go in the existing suites; flag it in the PR.

## 2. Monorepo and module boundary rules

- **Layout:** `apps/api` (Express 5, TS, Prisma, Vitest), `apps/web` (React 18, Vite, Tailwind), `packages/shared-types` (DTOs), `packages/validation` (Zod), `prisma/` (the only schema, migrations, seed), `e2e/` (Playwright).
- **Modules:** domain code lives in `apps/api/src/modules/<domain>`. Change another module's data **only through its service**; never write to its tables directly.
- **Packages:** web imports only `@jq/shared-types`; api imports `@jq/shared-types` and `@jq/validation`. Never import web code from api or the reverse.
- **PAUSE and flag cross-team impact before editing any shared contract:**
  - `packages/shared-types/src/index.ts`
  - `packages/validation/src/index.ts`
  - `prisma/schema.prisma` (and any file in `prisma/migrations/`)
  - `docs/api/openapi.yaml`
  - State who is affected, wait for DELMUS's go-ahead, then edit.
- **Keep in sync in one change:** Zod schema in `packages/validation`, DTO in `packages/shared-types`, the API handler/service, the frontend caller (`apps/web/src/services/api.ts`) and `docs/api/openapi.yaml`.
- Unbuilt routes use `todo(ticket, owner, summary)` from `apps/api/src/shared/todo.ts` (HTTP 501). Replace the matching stub when implementing a ticket.
- Frontend stubs render `ComingSoon` in `apps/web/src/app/App.tsx`.

## 3. Architecture and security guardrails (non-negotiable)

- **ADR-001 modular monolith:** one API, one deployment; boundaries are by convention, so review for violations.
- **ADR-002 Prisma/PostgreSQL:** one schema in `prisma/`, Prisma 6, `engineType = "client"`, `pg` adapter. Rules Prisma cannot express go in migration SQL.
- **Migrations:** one migration per change via `pnpm db:migrate:dev --name x`. Read the SQL and **never drop the partial index `assessment_attempts_one_open`** (a test checks it). Never edit an applied migration.
- **ADR-003 REST:** `/api/v1`, Zod validation, error shape `{ error: { code, message } }`. Keep `docs/api/openapi.yaml` current by hand.
- **ADR-004 AI:** go through the `AIProvider` interface and orchestrator; never call a vendor directly. Tests use the mock (`AI_ROUTE_*=mock`). No real AI with children before JQ-610 and JQ-612.
- **ADR-005 server-side gamification:** only the server scores and awards XP. XP is a ledger unique per `(learnerId, sourceType, sourceId)`. AI never awards XP or decides mastery. Ignore client-sent scores.
- **ADR-006 curriculum versioning:** import creates a draft, publish archives the old version, one published version platform-wide, classrooms store grade level not version-specific ids.
- **ADR-007 auth/RBAC:** Argon2id, hashed session tokens, HTTP-only cookie, CSRF on writes, origin check. Role check, then ownership check. **Another user's record answers 404.** Enforce permissions in the API, never only in the UI.
- **ADR-008 assessment integrity:** CREATED > IN_PROGRESS > SUBMITTED > GRADED. `submitAttempt` takes a per-learner lock and runs in one transaction. Answer keys never reach learners. Mastery uses the first graded try.
- **ADR-009 offline/PWA:** not in this release. Never cache answer keys or another user's data; grading stays online.
- **ADR-010 / SECURITY.md child data:** collect little; no public child registration; no names, ids or personal data in responses, logs or AI prompts; redaction is basic only; no identifying leaderboard.
- **Design tokens (`docs/architecture/DESIGN_COLOURS.md`):** Polar White `#F5F9FC` surfaces, Glacier Blue `#8EC5DE` headers/borders, Racing Red `#C8102E` primary actions, Ink `#102A3A` text. No white text on Glacier Blue. No green or yellow. Errors carry a symbol and message, never colour alone. Edit tokens only in `apps/web/src/styles/index.css`.
- All ADRs are still **Proposed**; JQ-809 moves them to Accepted.

## 4. Commands and verification

- Package manager: pnpm 10 (`pnpm@10.28.0`), Node >= 22, Turborepo. Use `pnpm`, never npm/yarn.
- Setup: `docker compose up -d`, `cp .env.example .env`, `pnpm install`, `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:seed`.
- Dev: `pnpm dev` (web :5173, API :4000).
- Real database: `pnpm db:bootstrap` (reference data and first admin; never the demo seed).
- Staging: `pnpm staging:smoke <url> --expect-ip <ip>`; browser test on a deployed site: `E2E_BASE_URL=<url> pnpm exec playwright test e2e/release1.spec.ts`. Runbook: `docs/deployment/DEPLOYMENT.md`.
- Lint: `pnpm lint`. Format: `pnpm format`.
- Typecheck: `pnpm typecheck` (turbo; api and web `tsc`).
- Build: `pnpm build` (runs `db:generate`, then turbo build; the API has no compile step).
- API tests (Vitest): `pnpm test`, or `pnpm --filter @jq/api test`. Single file: `pnpm --filter @jq/api exec vitest run tests/unit.test.ts`.
  - Needs a migrated, seeded **development** database; tests add users to it. Never point at real data.
- E2E (Playwright): `pnpm test:e2e`. Needs a **freshly** migrated and seeded DB. First run: `pnpm exec playwright install chromium`.
- Prisma: `pnpm db:migrate:dev --name x` (create), `pnpm db:migrate` (deploy).
- CI runs: install, generate, migrate, seed, lint, typecheck, test, build, e2e, `pnpm audit --audit-level=critical`.
- **Before calling any task done:** `pnpm lint && pnpm typecheck && pnpm test`; run `pnpm test:e2e` when UI or the learner journey is touched. If a command cannot run here, say so; never claim it passed.
- Tests for every change: success, bad input, wrong role, **another user's data**. Each new endpoint needs authorisation tests.
- Definition of done (`CONTRIBUTING.md`): "Done when" met, tests pass, permissions enforced in the API, no answer keys, secrets or child data in responses, logs or AI prompts, docs updated.

## 5. Backlog execution protocol

- Sources of truth: `docs/BACKLOG.md`, `docs/backlog.csv`, `docs/PROJECT_STATUS.md`. `backlog.csv` marks every ticket "To do" even where code exists, so **verify status in the code** (stubs, routes, migrations, tests) before writing anything.
- Do not start a ticket until DELMUS names it. Check its `Depends on` first (JQ-509, JQ-710 need JQ-805; JQ-801 needs JQ-110; JQ-808 needs JQ-802).
- Branch from `develop`: `feature/JQ-xxx-short-name`. One ticket per PR into `develop`; someone else reviews.
- On completion update, in the same PR: `docs/backlog.csv` status, `docs/PROJECT_STATUS.md`, `docs/api/openapi.yaml`, `docs/security/SECURITY.md` or the ADR if behaviour changed.
- Suggested order for my P0s: JQ-809, JQ-110, JQ-801, then JQ-211, JQ-805, JQ-612, JQ-808.
