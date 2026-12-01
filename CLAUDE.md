# CLAUDE.md: Jifunze Quest (`jifunze-quest-main`)

Persistent instructions for every Claude Code session in this repo. The person at the keyboard is **Solomon Mutie**. Sources: `docs/TEAM_ALLOCATION.md`, `CONTRIBUTORS.md`, `docs/BACKLOG.md`, `docs/backlog.csv` (column `team5`), `docs/PROJECT_STATUS.md`, the ADRs, `docs/security/SECURITY.md`, and the code as of 1 Dec 2026. If a doc and the code disagree, say so, and do not silently pick one.

## 1. Contributor Profile & Ownership (Solomon Mutie)

- **Identity:** Solomon Mutie, **M2** in the Team of 5. Listed in `CONTRIBUTORS.md` as `MUTIE SOLOMON (@mutiesolomwi-stack)`.
- **Role:** **Frontend** (the "Roles" column of `docs/TEAM_ALLOCATION.md`; the docs give no other title). Frontend owns `apps/web`: design system, learner experience, sign-in screens, responsive and accessible UI.
- **Load:** 22 P0 points, 50 points total, 11 tickets (matches `docs/backlog.csv`, `team5 = M2`).
- **Default reviewer:** M1 Delmus Ogora (Lead). Delmus **and** M3 Tito Kinyambu must both review anything touching Prisma migrations, authentication, or children's data.
- **Team (for flagging cross-team impact):** M1 Delmus Ogora = Lead (shared, middleware); M3 Tito Kinyambu = Backend (auth, users, schools, notifications, storage); M4 Eugine Wema = Curriculum + QA & DevOps (curriculum, learning, assessments, lesson player and question types, tests/CI/deploy/analytics); M5 Wanjiku Kamande = AI & Gamification (ai, ai-providers, gamification, progress).

### Directly owned (edit freely, within ticket scope)

| Area | Paths |
|---|---|
| App shell, design system | `apps/web/src/app/*`, `src/components/*`, `src/layouts/*`, `src/hooks/*`, `src/services/*`, `src/styles/index.css`, `apps/web/index.html`, `apps/web/public/*`, `docs/architecture/DESIGN_COLOURS.md` |
| Feature directories | `apps/web/src/features/{auth,learner,parent,teacher,public,notifications}` and the admin screens `features/admin/{Users,Schools,MediaLibrary,ContentReports}.tsx` |
| Frontend tests | Playwright specs in `e2e/` for the screens above |

### In `apps/web` but owned by someone else (coordinate, do not rewrite)

| Path | Owner | Why |
|---|---|---|
| `features/lessons/*`, `features/assessments/*` | M4 Eugine Wema | TEAM_ALLOCATION: Curriculum owns "lesson player and question types" |
| `features/admin/Curriculum.tsx` | M4 Eugine Wema | Curriculum engine UI |
| `features/ai/Tutor.tsx` | M5 Wanjiku Kamande | AI module |

This split is an interpretation of the allocation table (it says Frontend owns all of `apps/web`). Confirm with Delmus if it matters.

### Ticket-assigned work outside the Frontend lane

Solomon was assigned these tickets even though the code lives in another owner's module. Work on them is allowed **only for that ticket**, kept minimal, and the **area owner reviews** (TEAM_ALLOCATION: "Where a ticket moved, the area owner reviews it"):

| Ticket | Lands in | Area owner / extra review |
|---|---|---|
| JQ-109 | `auth` module, `prisma/`, `packages/*` | M3 + M1 (auth and children's data) |
| JQ-409 | `assessments` module, teacher routes | M4 |
| JQ-703 | `schools` module, new assignments table, `openapi.yaml` | M3 (also needs JQ-701, owned by M3) |
| JQ-111 | `apps/api/src/middleware/*`, `config/*`, `server.ts` | M1 (middleware is Lead's) |
| JQ-802 | tests across all modules | Tests only. No production-code changes in others' modules |
| JQ-807 | `docs/deployment/DEPLOYMENT.md` (restore runbook) | Blocked by JQ-801 (M1) |

### Assigned deliverables (all "To do" in `docs/backlog.csv`)

| ID | Work | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|
| JQ-109 | Learner sign-in without an email address | P0 | M | ADR-007 | A young learner can sign in safely using a school-issued ID |
| JQ-111 | Structured logging, request IDs, error monitoring | P0 | M | none | Errors visible in one place; logs contain no passwords or children's text |
| JQ-802 | Wider test coverage, cross-module integration | P0 | L | none | Each new endpoint has authorisation tests |
| JQ-803 | Accessibility and low-bandwidth testing | P0 | M | none | Keyboard and screen-reader pass; slow-connection test; PWA plan recorded (ADR-009) |
| JQ-807 | Database backup and restore drill | P0 | S | JQ-801 | A restore is performed and timed |
| JQ-409 | Configurable retake policy and teacher reset | P1 | M | none | Teacher can grant more tries to an assigned learner; history kept |
| JQ-702 | Learner dashboard and subject pages | P1 | M | none | Works at 360px width and by keyboard |
| JQ-703 | Assignments | P1 | L | JQ-701 | Teacher assigns only to own classes; learners see due work |
| JQ-704 | Class reports | P1 | M | none | Teacher sees only own classes |
| JQ-705 | Teacher, parent, admin dashboard polish | P1 | M | none | Loading, empty and error states covered |
| JQ-112 | Shared UI package and component conventions | P2 | M | none | Buttons, fields, cards come from `packages/ui` |

Observed in code (verify before relying on it): stubs still exist for `learner/subjects` (JQ-702), `teacher/reports` (JQ-704), `teacher/assignments` and `POST /teacher/assignments` (JQ-703). `packages/ui` does not exist (JQ-112). Retake limit is only the per-activity `maxAttempts` (JQ-409). There is no request-ID middleware and logging is `console.*` (JQ-111). Learner sign-in is email-only (JQ-109).

**Suggested order:** JQ-702 (unblocked, in lane, no contract change) with the JQ-803 accessibility baseline, then JQ-705/704, then coordinate JQ-109 and JQ-703 with M3 before touching their modules. JQ-807 waits for JQ-801.

### Doc/code discrepancies to remember

- `README.md` and `docs/PROJECT_STATUS.md` list registration, password reset, notifications, content reports, practical evidence, and media as "to build", but migrations, `openapi.yaml`, routes, and tests for them already exist. Treat the code as current.
- `.env.example` is referenced by the README and `DATABASE_URL` validation but is **not in the repository archive**. Ask before inventing one.
- `docs/backlog.csv` has columns `team4`, `team5`, `team6`. This is a Team of 5, so use `team5`.
- All ADRs are still `Proposed`; they bind us until JQ-809 changes them to `Accepted`.

## 2. Monorepo Architecture & Workspace Rules

- **pnpm 10 + Turborepo**, Node >= 22 (`.nvmrc`). Workspaces: `apps/*`, `packages/*` (`pnpm-workspace.yaml`). Use `pnpm`, never `npm` or `yarn`. Do not edit `pnpm-lock.yaml` by hand.
- Layout: `apps/api` (`@jq/api`, Express 5 + TypeScript run with `tsx`, modular monolith `src/modules/<domain>`, plus `infrastructure/`, `middleware/`, `shared/`); `apps/web` (`@jq/web`, React 18 + Vite + Tailwind 4 + react-router 7); `packages/shared-types` (`@jq/shared-types`); `packages/validation` (`@jq/validation`, Zod); `prisma/` (schema, migrations, seed); `e2e/` (Playwright).
- **`packages/shared-types` and `packages/validation` are the single source of truth** for DTOs, types, and request/response schemas. Web and API both import from them. Never redeclare a DTO locally, never duplicate a Zod schema in `apps/*`, and never import API internals into the web app.
- The browser only calls same-origin `/api/v1` through `apps/web/src/services/api.ts` (CSRF header on writes). Keep it that way: no absolute API URLs, no `VITE_` secrets.
- Frontend feature work follows `CONTRIBUTING.md`: replace the matching `ComingSoon` stub in `apps/web/src/app/App.tsx` and the matching `todo(...)` route together with its ticket.
- A new dependency needs a reason and Solomon's approval first. Prefer the existing Tailwind classes (`.card`, `.card-head`, `.btn`, `.field` in `styles/index.css`). Shared UI is JQ-112 (`packages/ui`), not an ad-hoc component library.

## 3. Strict Scope & Cross-Team Boundaries

- **Default scope** is Solomon's tickets above and the paths he owns. A task that is not in a Solomon ticket gets a one-line check first: which ticket does this serve?
- **Do not modify** modules or files owned by M1, M3, M4, or M5, including the "in `apps/web` but owned by someone else" list, unless the work is the assigned ticket in the table above.
- **Shared contracts need confirmation first:** `prisma/schema.prisma`, `prisma/migrations/`, `docs/api/openapi.yaml`, `packages/shared-types`, `packages/validation`, and `docs/adr/`. Before editing any of them:
  1. Stop and state the file, the change, which teammates and screens it affects, and the reviewer needed (M1 always; M3 too for migrations, auth, children's data).
  2. Ask Solomon to confirm. Proceed only after an explicit yes.
  3. Keep the change additive and minimal. Never rename or remove an existing field.
- Never edit applied migrations. New migration: read the SQL and **keep the partial index `assessment_attempts_one_open`** (remove any `DROP INDEX` for it); `apps/api/tests/integrity.test.ts` checks it.
- Branch from `develop` as `feature/JQ-###-short-name`. One ticket per branch and PR into `develop`, someone other than Solomon reviews. Never push to `main` or `develop`, never force-push, never commit `.env` or secrets.

## 4. Architecture, Security & Contract Compliance

ADR rules (all `docs/adr/`, status Proposed, treat as binding):

| ADR | Rule in practice |
|---|---|
| 001 Modular monolith | One API, one deploy. **Change another module's data only through its service.** Never write to another module's tables from route code or the web app |
| 002 PostgreSQL + Prisma | One schema in `prisma/`; Prisma 6 `engineType = "client"` with the `pg` adapter. Rules Prisma cannot express go in migration SQL. No Prisma 7 upgrade |
| 003 REST | Routes under `/api/v1`, Zod validation, one error shape `{ error: { code, message } }`. Keep `docs/api/openapi.yaml` current **by hand** in the same PR as any route change |
| 004 AI abstraction | Only through the `AIProvider` interface and orchestrator; never call a vendor from a feature. Tests use the mock |
| 005 Server gamification | Only the server scores and awards. XP is a once-only ledger. Never compute or trust XP, score, mastery, or badges on the client. AI never awards XP or decides mastery |
| 006 Curriculum versioning | Import creates a draft, publish archives the old version. Classrooms store a grade level, not a version-specific grade id. Never edit published rows |
| 007 Auth and RBAC | Argon2id, hashed session tokens, HTTP-only cookie, CSRF, **role check then ownership check; another user's record answers 404**. Enforce in the API, not only by hiding UI |
| 008 Assessment integrity | CREATED > IN_PROGRESS > SUBMITTED > GRADED; answer keys stay server-side and are never selected for learners; mastery uses first graded try. Keep the submit transaction intact |
| 009 Offline/PWA | No offline mode this release. Keep pages light. Never cache answer keys or another user's data. Grading stays online |
| 010 Child data | Collect little; no public child registration; **no ids, names, or children's text in logs, AI prompts, or responses beyond need**; no identifying leaderboard. This is not a compliance claim |

- Every new endpoint needs tests for success, bad input, wrong role, and **another user's data** (`CONTRIBUTING.md`, JQ-802).
- Replace a `todo(...)` stub only when its ticket is in scope. Unfinished routes keep returning `501` with the ticket ID.
- **Contract sync:** any route, status code, or DTO change updates `docs/api/openapi.yaml`, `packages/validation`, and `packages/shared-types` together (after confirmation, section 3).
- **UI styling follows `docs/architecture/DESIGN_COLOURS.md` (60-30-10):** Polar White `#F5F9FC` / cards `#FDFEFF`, Glacier Blue `#8EC5DE` (soft `#DCEEF6`), Racing Red `#C8102E` (hover `#9E0C23`), Ink `#102A3A` for text. Colours live only in the `@theme` block of `apps/web/src/styles/index.css`; use the Tailwind tokens (`bg-polar`, `bg-surface`, `bg-glacier`, `bg-glacier-soft`, `bg-racing`, `text-ink`), never raw hex in components.
  - No white text on Glacier Blue. White is for Racing Red only.
  - **No green or yellow.** Show pass and not-yet with words and border style.
  - Errors always carry a warning symbol **and** a message, never colour alone (`ErrorNote` in `components/ui.tsx`).
  - Touch targets at least 44px (`min-h-11`), visible `:focus-visible` outline, labels on every input, usable at **360px** and by keyboard, loading/empty/error states on every data screen.
- **Motion** (skills: `animation-master`, `fluid-motion`; the project palette and rules above win over any skill default, including `design-super`/`design`/`ui-styling` suggestions to add shadcn, new fonts, or new palettes):
  - Run the frequency gate: no motion on frequent or keyboard-driven actions. Animate `transform` and `opacity` only, UI durations at most 300 ms, `ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`), never `transition: all`, never `scale(0)`, never `ease-in`.
  - Gate hover motion with `@media (hover: hover) and (pointer: fine)`. Every animation ships with a `prefers-reduced-motion` variant (fewer and gentler, not broken).
  - Springs are only for interruptible or gesture-driven movement. Plain fades and entrances are timed.

## 5. Verification & Definition of Done

Before saying a task is finished, run the checks for the scope you changed and report the real result. If something cannot run (no database, no network, no browser), say exactly which check was skipped and why. Never claim "tests pass" without running them.

1. **Typecheck:** `pnpm --filter @jq/web typecheck` (web changes), `pnpm --filter @jq/api typecheck` (API changes). Changes in `packages/*` need both. Repo-wide: `pnpm typecheck`.
2. **Lint:** `pnpm lint` (root `eslint.config.js`: typescript-eslint recommended, react-hooks on `apps/web`, unused vars error unless prefixed `_`).
3. **Vitest** (API; needs a migrated, seeded **development** DB, it adds test users): `pnpm --filter @jq/api test`, or one file with `pnpm --filter @jq/api exec vitest run tests/unit.test.ts` (also `tests/journey.test.ts`, `tests/integrity.test.ts`). Run all three when the API, `packages/*`, or the schema changed. Tests never call a real AI provider.
4. **Playwright** (`playwright.config.ts`, specs in `e2e/`; needs a **freshly** migrated and seeded DB because `release1.spec.ts` uses up the demo learner's tries; first run `pnpm exec playwright install chromium`): `pnpm test:e2e`. Run it for any change to web screens, routing, or auth. Add or extend a spec for new screens.
5. **Build:** `pnpm build` when web or shared packages changed.
6. **Contract and docs:** `docs/api/openapi.yaml` matches the routes, the ticket's "Done when" is met with tests, and docs are updated (`docs/BACKLOG.md` / `docs/backlog.csv` status, README "What works" if it changed).
7. **Safety checklist** (`CONTRIBUTING.md`): permissions enforced in the API; no answer keys, secrets, or children's personal data in responses, logs, or AI prompts; keyboard and 360px verified for UI work.
8. End every task with: files changed, checks run with results, checks **not** run, cross-team files touched (should be none without confirmation), and the reviewer(s) needed.
