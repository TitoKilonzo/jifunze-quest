# Jifunze Quest — QA Reports

---

## 2026-12-03 — QA Release Readiness Review (`qa/review-2026-12-03`)

- **Branch tested:** `dev-jifunze-quest` (`0badba7`)
- **Team allocation reference:** [TEAM_ALLOCATION.md](file:///c:/Users/pc/OneDrive/Documents/jifunze-quest/docs/TEAM_ALLOCATION.md) (`M1` Delmus Ogora — Lead; `M2` Solomon Mutie — Frontend; `M3` Tito Kinyambu — Backend; `M4` Eugine Wema — Curriculum + QA & DevOps; `M5` Wanjiku Kamande — AI & Gamification)
- **Live URL tested:** `https://jifunze-quest.onrender.com` (HTTP/API & asset inspection; `chrome_devtools` MCP browser server failed to initialize in this environment, so visual/DOM checks were cross-verified via local build + source inspection and live HTTP probes)
- **Local checks run:** `npm install` (0 vulnerabilities), `npm run build` (PASS; Vite web shell `231.27 kB` raw / `73.19 kB` gzip; lazy route chunks `1.07–8.37 kB` raw), `npm run typecheck` (PASS), `npm run lint` (0 errors, 1 pre-existing warning in `Notifications.tsx`), 10 non-DB unit test files (`143/143` tests PASS). DB-backed integration/E2E suites (`journey.test.ts`, `tickets.integration.test.ts`, `lesson-approval.integration.test.ts`, Playwright) were not executed locally because local PostgreSQL lacked `jq` credentials (`28P01`).

### 1. Summary (Counts by Severity)

Includes the 35 tracked observations (`P-01`..`P-04`, `B-01`..`B-08`, `C-01`..`C-06`, `K-01`..`K-06`, `T-01`..`T-11`) plus 2 newly discovered regressions/issues (`N-01`, `N-02`):

| Severity | Confirmed / Open | Partially Fixed | Already Fixed | Not Reproduced | Total |
|---|---|---|---|---|---|
| **P0 (Blocker)** | 1 (`K-01`) | 1 (`B-02`) | 1 (`B-01`) | 0 | **3** |
| **P1 (High)** | 19 (`P-01`, `P-04`, `B-03`, `B-04`, `B-05`, `B-06`, `B-07`, `C-01`, `C-02`, `C-03`, `C-04`, `K-02`, `K-03`, `T-01`, `T-02`, `T-04`, `T-05`, `T-06`, `T-07`, `T-10`, `N-01`) | 1 (`K-04` / `B-04` partial) | 0 | 0 | **22** |
| **P2 (Medium)** | 11 (`P-02`, `P-03`, `C-05`, `C-06`, `K-05`, `K-06`, `T-03`, `T-08`, `T-09`, `T-11`, `N-02`) | 0 | 0 | 0 | **11** |
| **P3 (Low)** | 1 (`B-08`) | 0 | 0 | 0 | **1** |
| **Total** | **32** | **2** | **1** | **0** | **37** |

*(Note: shared items `T-02`/`K-02`, `T-03`/`K-03`, `T-11`/`K-06` are counted under their respective role IDs above; `K-04` is Pass on `/play` external links/ads/free-text except `/play` route itself does not exist — the lesson player is at `/learner/lessons/:id`.)*

---

### 2. Recent Commits Tested (`c33851e`..`0badba7`)

| Commit | Summary | Feature Tested | Result | Regressions / Notes |
|---|---|---|---|---|
| `f0a0f3e` | `feat(curriculum): per-lesson content review and approval (JQ-208)` | `GET /admin/curriculum/lessons`, `POST /admin/curriculum/lessons/:id/review`, `publishVersion` guard, `lesson-approval.test.ts` (4/4 pass) | **Pass (API)** | Frontend `ContentApproval.tsx` was later overwritten by `dadce91` (see `N-01`). |
| `d21c19c` | `fix(lint): remove unused AppError import and fix useEffect dependency` | `npm run lint` | **Pass (partial)** | `AppError` fixed; `dadce91` partially reverted `Notifications.tsx`, leaving 1 `react-hooks/exhaustive-deps` warning (`N-02`). |
| `e1ca5e7` | `docs: update backlog status for M5 tickets` | `docs/backlog.csv` | **Pass** | Docs-only update. |
| `dadce91` | `chore: update jifunze-quest from latest build archive` | `App.tsx` lazy routes, `packages/ui`, assignments, retakes | **Fail (Regression)** | Reverted `JQ-208` admin UI (`ContentApproval.tsx` deleted, `/admin/content` reset to `<ComingSoon />`) and `Notifications.tsx` hook fix. |
| `35f74df` | `feat(delmus): add user search, cross-version activity ID, opt-in leaderboard, contact inbox, child data protection, and governance docs` | `POST /public/contact`, `GET /admin/contact-messages`, `GET /admin/users` pagination, `POST /admin/users/:id/erase`, `DPIA` | **Pass** | Verified live: `/admin/contact-messages` (200), `/admin/users?page=1&pageSize=10` (200, `total=14`). |
| `08a0fd4` | `chore(workspace): switch fully to npm workspaces, ignore .vscode, and sync docs` | `npm install`, `npm run build`, `npm run typecheck` | **Pass** | Clean npm workspace build & typecheck. |
| `a77c56a` | `feat: add Prisma configuration file for database setup and migrations` | `prisma.config.ts`, `npx prisma generate`, `curriculum.routes.ts` | **Pass** | Restored `JQ-208` backend routes; note `prisma.config.ts` requires `DATABASE_URL` even for `prisma generate`. |
| `3921721` | `fix: correct member selection in listSchools function and add retakeFixtureAttemptId in integration tests` | `admin.service.ts`, `tickets.integration.test.ts` | **Pass (static)** | Typechecks cleanly; integration test requires Postgres. |

---

### 3. Issues by Role

> **Ownership mapping (per [TEAM_ALLOCATION.md](file:///c:/Users/pc/OneDrive/Documents/jifunze-quest/docs/TEAM_ALLOCATION.md)):**
> - **Delmus Ogora (`M1`, Lead):** Architecture, schema/migration/API-contract/security reviews, `JQ-107`, `JQ-509`, `JQ-612`, `JQ-710`, `JQ-801`, `JQ-805`, `JQ-808`, `JQ-809` (default reviewer: `M3` Tito Kinyambu).
> - **Solomon Mutie (`M2`, Frontend):** `apps/web`, `packages/ui` (`JQ-112`), `JQ-702`, `JQ-703`, `JQ-704`, `JQ-705`, `JQ-802`, `JQ-803` (default reviewer: `M1` Delmus Ogora).
> - **Tito Kinyambu (`M3`, Backend):** `auth`, `users`, `schools`, `notifications`, curriculum API support, storage (`JQ-105`, `JQ-305`, `JQ-701`, `JQ-708`, `JQ-806`) (default reviewer: `M1` Delmus Ogora).
> - **Eugine Wema (`M4`, Curriculum + QA & DevOps):** `curriculum`, `learning`, `assessments`, content files, lesson player (`JQ-206`, `JQ-208`, `JQ-209`, `JQ-210`, `JQ-309`, `JQ-310`), plus Tests, `.github`, `analytics` (`JQ-707`), `JQ-804` (default reviewer: `M3` Tito Kinyambu; paired with `M1` on `JQ-209`).
> - **Wanjiku Kamande (`M5`, AI & Gamification):** `ai`, `ai-providers`, `gamification`, `progress` (`JQ-505`, `JQ-506`, `JQ-508`, `JQ-605`, `JQ-607`, `JQ-608`, `JQ-609`, `JQ-610`, `JQ-611`) (default reviewer: `M3` Tito Kinyambu).
> - **Dual review rule:** Anything touching Prisma migrations, authentication, or children's data requires review from both `M1` (Delmus Ogora) and `M3` (Tito Kinyambu).

#### Role 1: Platform

- **P-01 [P1] Media storage is not configured on Render**
  - **Status:** Confirmed
  - **Steps to reproduce:** Sign in as `admin@jifunze.ac.ke` on live (`https://jifunze-quest.onrender.com`) -> `POST /api/v1/admin/media/uploads` (or use Admin > Media Library).
  - **Expected:** Presigned upload URL returned and upload/read/delete supported.
  - **Actual:** Live returns `503 {"error":{"code":"MEDIA_STORAGE_UNAVAILABLE","message":"Media storage is not configured"}}`.
  - **Owner:** Tito Kinyambu (`M3`, Backend/storage — `JQ-305`) + Delmus Ogora (`M1`, Lead/Render deploy — `JQ-801`); Reviewer: `M1`/`M3`
  - **Suggested fix:** Configure S3-compatible bucket & `S3_*` env vars on Render; test upload/read/delete. Until configured, disable the Media Library upload form in `apps/web/src/features/admin/MediaLibrary.tsx` with a single-line notice.
  - **Acceptance criteria:** Upload, read, and delete succeed on staging/live, or upload UI is disabled with a clear one-line status message.

- **P-02 [P2] Performance: lazy media, KB compression, caching, bundle budget**
  - **Status:** Confirmed (route code-splitting exists in `apps/web/src/app/App.tsx`, main gzip bundle is `73.19 kB` and lazy chunks `1–8 kB`; however, no image/audio KB compression pipeline, no `loading="lazy"` image policy, no bundle-size CI budget).
  - **Steps to reproduce:** Inspect `apps/web/src/features/public/Home.tsx` (`<img>` without `loading="lazy"`), `apps/api/src/modules/media/` (accepts up to 5 MB images / 15 MB audio with no compression), and `render.yaml` / `apps/api/src/app.ts`.
  - **Expected:** Images compressed to KB (WebP/AVIF), audio loaded on demand, caching headers verified, bundle-size budget enforced.
  - **Actual:** Only route-level `React.lazy` and Cloudflare Brotli (`Content-Encoding: br`, `Cache-Control: public, max-age=31536000, immutable` on `/assets/*`) are active; media assets can be multi-MB uncompressed.
  - **Owner:** Solomon Mutie (`M2`, Frontend — `JQ-803` low-bandwidth) + Eugine Wema (`M4`, QA & DevOps); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Add client/server image optimization (WebP/AVIF, target < 150 KB), `loading="lazy"` on non-hero images, `preload="none"` on audio, and a Vite `chunkSizeWarningLimit` / CI size check.
  - **Acceptance criteria:** First load < 3s on 3G (excluding Render cold start), JS initial payload < 300 KB, images < 150 KB, audio loaded on demand.

- **P-03 [P2] CI: add Lighthouse budget check**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `.github/workflows/ci.yml`.
  - **Expected:** CI runs lint, typecheck, test, build, and Lighthouse performance budget check.
  - **Actual:** `.github/workflows/ci.yml` runs `db:generate`, `db:migrate`, `db:seed`, `lint`, `typecheck`, `test`, `build`, `test:e2e`, `audit`, but has no Lighthouse CI / bundle budget step.
  - **Owner:** Eugine Wema (`M4`, QA & DevOps — `.github`/CI); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Add `@lhci/cli` or Playwright performance budget assertion against `npm run build` preview in CI.
  - **Acceptance criteria:** CI fails if mobile Lighthouse performance score or bundle budget regresses below agreed threshold.

- **P-04 [P1] Notification delivery channels and sender configuration**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/api/src/modules/notifications/notifications.service.ts` and `apps/api/src/infrastructure/email/smtp.ts`.
  - **Expected:** Defined channels (in-app, email, SMS) and documented sender config.
  - **Actual:** Only in-app `notifications` table exists; SMTP is wired only for password reset, and SMS is not configured or documented.
  - **Owner:** Tito Kinyambu (`M3`, Backend/`notifications` — `JQ-708`) + Delmus Ogora (`M1`, Lead/deployment env); Reviewer: `M1`
  - **Suggested fix:** Define channel architecture (in-app + email via SMTP; defer or configure SMS provider) and document env vars in `docs/deployment/DEPLOYMENT.md`.
  - **Acceptance criteria:** Notification channels and sender env vars are documented and verified end-to-end for configured channels.

---

#### Role 2: Backend and Data

- **B-01 [P0] Password hashing & no hash leakage**
  - **Status:** Already fixed (Argon2id)
  - **Steps to reproduce:** Inspect `apps/api/src/modules/auth/auth.service.ts` (lines 2, 12, 25, 47, 67), `apps/api/src/modules/users/users.service.ts` (lines 9, 60–70), and `apps/api/src/infrastructure/logging/logger.ts`.
  - **Expected:** Passwords hashed with salted bcrypt or argon2 before storing; never plaintext; never returned in API responses or logs.
  - **Actual:** `@node-rs/argon2` (`Argon2id` with per-password salt) is used in `hashPassword`; `listAdminUsers` and `login` never select or return `passwordHash`.
  - **Owner:** Tito Kinyambu (`M3`, Backend/`auth`); Reviewer: `M1` Delmus Ogora (dual review for auth)
  - **Suggested fix:** None required for security; confirm with team if Argon2id satisfies the requirement (no change needed over bcrypt).
  - **Acceptance criteria:** Verified by code audit and `unit.test.ts` / `authz.unit.test.ts`.

- **B-02 [P0] Contact/inquiry messages destination, admin inbox, spam/rate-limit**
  - **Status:** Partially fixed (`JQ-710` implemented in `35f74df`, missing email-to-admin & `name`/`phone` fields per `T-10`)
  - **Steps to reproduce:** Inspect `apps/api/src/modules/reports/contact.service.ts`, `apps/api/src/modules/reports/reports.routes.ts`, `apps/web/src/features/admin/ContentReports.tsx`; live `GET /api/v1/admin/contact-messages` returned `200`.
  - **Expected:** Store inquiries in DB, email admin, provide admin inbox, validate, rate-limit, and spam-protect.
  - **Actual:** Stored in `contact_messages` (90-day retention), admin inbox exists under `/admin/reports`, honeypot (`website`) + rate limiting exist, **but** no email notification is sent to admin and schema still expects `senderRole` + `topic` instead of `name` + `phone` (`T-10`).
  - **Owner:** Delmus Ogora (`M1`, Lead — `JQ-710`); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Update `contactMessageSchema` + `contact_messages` for `name`, `phone`, `message`, and optionally trigger admin email notification when SMTP is configured.
  - **Acceptance criteria:** Submitting inquiry stores `name`, `phone`, `message`, notifies admin, and appears in Admin inbox.

- **B-03 [P1] Data erasure workflow (statuses, actions, audit, requester notification)**
  - **Status:** Confirmed (partial)
  - **Steps to reproduce:** Inspect `apps/api/src/modules/schools/schools.service.ts` (`requestLearnerErasure`) and `apps/api/src/modules/users/users.service.ts` (`eraseUserData`).
  - **Expected:** Tracked erasure request records with statuses (`pending`, `approved`, `rejected`, `completed`), action endpoints, audit log, requester notification, and media cleanup.
  - **Actual:** `requestLearnerErasure` only creates an in-app `Notification` for admins and an `AuditLog`; there is no `erasure_requests` table/status workflow, no Approve/Reject endpoint, no requester notification on completion, and no `MediaAsset` deletion/cleanup.
  - **Owner:** Delmus Ogora (`M1`, Lead — `JQ-805`) + Tito Kinyambu (`M3`, Backend/`users` & `schools`); Reviewer: both `M1` & `M3` (children's data + migration)
  - **Suggested fix:** Add `ErasureRequest` model (`PENDING`, `APPROVED`, `REJECTED`, `COMPLETED`, `reason`), admin endpoints to review/complete, notify guardian on status change, and clean up linked learner media.
  - **Acceptance criteria:** Admin can view, approve, reject (with reason), and complete requests; guardian receives status notification; learner PII & media are erased.

- **B-04 [P1] Admin data operations (deactivate/delete users, erase media, archive/edit curriculum)**
  - **Status:** Confirmed (partial)
  - **Steps to reproduce:** Inspect `apps/api/src/modules/users/users.routes.ts`, `apps/api/src/modules/media/media.routes.ts`, `apps/api/src/modules/curriculum/curriculum.routes.ts`.
  - **Expected:** Endpoints to deactivate/delete users, erase media, archive old curriculum versions, and edit/correct wrong curriculum with versioning.
  - **Actual:** `POST /admin/users/:userId/erase` exists, but no user deactivate/reactivate endpoint, no `DELETE /admin/media/:id` endpoint, no `POST /admin/curriculum/versions/:id/archive` endpoint, and no draft cloning/editing endpoint for curriculum corrections.
  - **Owner:** Tito Kinyambu (`M3`, Backend/`users` & `storage`) + Eugine Wema (`M4`, Curriculum); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Add `PATCH /admin/users/:id/status`, `DELETE /admin/media/:id` (with S3 object deletion), `POST /admin/curriculum/versions/:id/archive`, and draft-clone/edit endpoints.
  - **Acceptance criteria:** All four admin lifecycle operations are audited, role-protected (`ADMIN`), and tested.

- **B-05 [P1] Notifications model and real preferences**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `prisma/schema.prisma` (`Notification`, `NotificationPreference`) and `apps/api/src/modules/notifications/notifications.service.ts`.
  - **Expected:** `type`, `source` (`system`/`tutor`/`admin`), `recipient`, `channel`, `read` state, event triggers (assignment due, result ready, erasure update), and meaningful preferences.
  - **Actual:** `Notification` only has `id, userId, title, body, readAt, createdAt` (no `type`, `source`, or `channel`); `NotificationPreference` only has a single `inAppEnabled` boolean.
  - **Owner:** Tito Kinyambu (`M3`, Backend/`notifications` — `JQ-708`); Reviewer: `M1` Delmus Ogora (migration)
  - **Suggested fix:** Extend `Notification` (`type`, `source`, `channel`) and `NotificationPreference` (per-event/per-channel toggles) and wire triggers for assignment due, result ready, and erasure updates.
  - **Acceptance criteria:** Triggers create typed notifications respecting per-channel preferences.

- **B-06 [P1] Consent records (scope, policy version, timestamp, withdrawal)**
  - **Status:** Confirmed (partial)
  - **Steps to reproduce:** Inspect `GuardianRelationship` in `prisma/schema.prisma` and `updateGuardianConsent` in `apps/api/src/modules/schools/schools.service.ts`.
  - **Expected:** Record what was consented to (granular items), by whom, `policyVersion`, timestamp, and withdrawal history.
  - **Actual:** Only a single boolean `consentGranted`, `consentRecordedAt`, and free-text `consentNote` are stored on `GuardianRelationship` (overwritten on toggle; no `policyVersion` or per-purpose history).
  - **Owner:** Delmus Ogora (`M1`, Lead — `JQ-805`) + Tito Kinyambu (`M3`, Backend — `JQ-105`); Reviewer: both `M1` & `M3` (children's data + migration)
  - **Suggested fix:** Add `ConsentRecord` append-only table (`guardianId`, `learnerId`, `purpose`, `policyVersion`, `granted`, `recordedAt`).
  - **Acceptance criteria:** Every grant/withdrawal is append-only with policy version and specific scope.

- **B-07 [P1] API pagination (`limit`/`cursor` + `total`)**
  - **Status:** Confirmed (only `/admin/users` is paginated)
  - **Steps to reproduce:** Inspect `apps/api/src/modules/schools/schools.routes.ts`, `assignments.service.ts`, `reports.routes.ts`, `users.routes.ts`.
  - **Expected:** Pagination (`page`/`pageSize` or `limit`/`cursor` + `total`) on classrooms, assignments, reports, and users.
  - **Actual:** `GET /admin/users` supports `page`, `pageSize`, `total`; `GET /teacher/classrooms`, `GET /teacher/assignments`, `GET /learner/assignments`, `GET /admin/content-reports`, and `GET /admin/contact-messages` return unpaginated arrays (some capped with `take: 100`).
  - **Owner:** Tito Kinyambu (`M3`, Backend) + Delmus Ogora (`M1`, Lead — API contracts & `JQ-107`); Reviewer: `M1`/`M3`
  - **Suggested fix:** Add shared pagination query schema and `{ items, total, page, pageSize, totalPages }` response shape across list endpoints.
  - **Acceptance criteria:** All list endpoints accept pagination parameters and return `total`.

- **B-08 [P3] `JQ-609` (AI management) and `JQ-707` (Admin analytics) not built**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/api/src/modules/analytics/analytics.routes.ts` (`todo("JQ-707", ...)`) and `apps/web/src/app/App.tsx` lines 208–209 (`ai-management`, `analytics` stubs).
  - **Expected:** Tracked as Phase 5 backlog work; hidden or clearly marked until built.
  - **Actual:** Both routes render `<ComingSoon />` in the admin sidebar.
  - **Owner:** Wanjiku Kamande (`M5`, AI & Gamification — `JQ-609`); Eugine Wema (`M4`, QA & DevOps — `JQ-707`); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Hide links in `App.tsx` for Release 1 (`T-08`), implement in Phase 5.
  - **Acceptance criteria:** No dead/stub links exposed in production navigation.

---

#### Role 3: Curriculum and Content

- **C-01 [P1] Microcopy: concise errors and unavailable-feature messages**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/components/ui.tsx` (`ComingSoon`), `apps/api/src/shared/todo.ts`, and `apps/web/src/features/` error messages.
  - **Expected:** One short line: what happened + what to do.
  - **Actual:** Messages include internal ticket IDs/owner names (`Not built yet. Ticket JQ-707, owner: QA & DevOps. See docs/BACKLOG.md.`) or verbose developer phrasing.
  - **Owner:** Eugine Wema (`M4`, Curriculum) + Solomon Mutie (`M2`, Frontend); Reviewer: `M1`/`M3`
  - **Suggested fix:** Create a microcopy sheet replacing internal jargon with plain user-facing one-liners.
  - **Acceptance criteria:** Every error and empty/unavailable state is 1 short plain-language sentence with a clear next action.

- **C-02 [P1] Parent consent and erasure plain-language wording**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/features/parent/Dashboard.tsx` lines 85–127.
  - **Expected:** Plain-language explanation of what consent covers (e.g., learner progress, quiz results, teacher feedback), why, and what withdrawal/erasure does.
  - **Actual:** Buttons only say `Grant consent` / `Withdraw consent` and `Request data erasure` with no explanation of data scope or consequences.
  - **Owner:** Delmus Ogora (`M1`, Lead — `JQ-805`) + Solomon Mutie (`M2`, Frontend); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Draft approved plain-language consent & erasure copy for `ParentDashboard.tsx`.
  - **Acceptance criteria:** Parent sees clear scope and consequences before confirming consent or erasure.

- **C-03 [P1] Terms of Service and Privacy Policy (Kenya DPA 2019)**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/app/App.tsx` and `apps/web/src/features/public/About.tsx` line 66 (*"This page is not a privacy policy."*).
  - **Expected:** Complete Terms of Service and Privacy Policy covering Kenya DPA 2019 (consent, minimal data, erasure rights, DPO/data protection contact).
  - **Actual:** No Privacy Policy or Terms of Service copy or standalone pages exist.
  - **Owner:** Delmus Ogora (`M1`, Lead — `JQ-805`); Reviewer: `M3` Tito Kinyambu + external qualified legal/DPO
  - **Suggested fix:** Author Privacy Policy and Terms of Service copy and publish on `/privacy` and `/terms`.
  - **Acceptance criteria:** Both documents are reviewed against Kenya DPA 2019 and linked from public footer and Parent dashboard.

- **C-04 [P1] Language audit: English + Kiswahili text & PP1–Grade 2 audio**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `prisma/seed/content/grade1-demo.json` and `https://jifunze-quest.onrender.com/api/v1/learner/curriculum`.
  - **Expected:** Every instruction in English and Kiswahili text; audio available for PP1 to Grade 2.
  - **Actual:** Demo Grade 1 lesson (`Cleaning My Body`) is English-only with 0 Kiswahili instructions and 0 audio questions/narration; no Playgroup/PP1/PP2/Grade 2–4 content exists yet.
  - **Owner:** Eugine Wema (`M4`, Curriculum — `JQ-209`, paired with `M1` Delmus Ogora); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Audit and author bilingual (EN + SW) instructions and audio recordings for Playgroup/PP1–Grade 2.
  - **Acceptance criteria:** 100% of learner-facing instructions include EN + SW text; PP1–Grade 2 lessons include on-demand audio.

- **C-05 [P2] Public site copy (About, "who it is for", FAQ, Contact, Notifications)**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/features/public/About.tsx`, `Home.tsx`, `Contact.tsx`, and `apps/web/src/features/notifications/Notifications.tsx`.
  - **Expected:** Updated copy for About (including "who it is for"), dedicated FAQ, simplified Contact, and notification setting descriptions.
  - **Actual:** "Who it is for" (`RoleGuide`) is on `Home.tsx`; FAQ is embedded in `About.tsx`; notification setting only says `"Receive in-app notifications"`.
  - **Owner:** Solomon Mutie (`M2`, Frontend) + Eugine Wema (`M4`, Curriculum); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Supply finalized copy alongside `T-04`, `T-09`, `T-10`.
  - **Acceptance criteria:** Copy reviewed and integrated across public pages and notification settings.

- **C-06 [P2] Curriculum audit against KICD designs**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `prisma/seed/content/grade1-demo.json` (`sourceNote: "DEMO CONTENT written to test the software. NOT verified against official KICD curriculum designs."`).
  - **Expected:** KICD-aligned curriculum for Playgroup to Grade 4 with inaccurate items listed and demo/old versions archived.
  - **Actual:** Only unverified Grade 1 demo content (`0.1.0`) is published.
  - **Owner:** Eugine Wema (`M4`, Curriculum — `JQ-209`, paired with `M1` Delmus Ogora); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Complete `JQ-209` verification against official KICD designs, import verified version, and archive `0.1.0`.
  - **Acceptance criteria:** Every published outcome references verified KICD codes and has a second-person review (`JQ-208`).

---

#### Role 4: Child Experience

- **K-01 [P0] Learner dashboard: after a quiz, "View answers" returns "Something went wrong"**
  - **Status:** Confirmed (root cause identified on live & local code)
  - **Steps to reproduce:**
    1. Sign in as `learner@jifunze.ac.ke` on live (`https://jifunze-quest.onrender.com`).
    2. Fetch `/api/v1/learner/progress` -> get an `attemptId` (`cmx6chifj00034rhgx3m4f4h9`).
    3. Request `GET /api/v1/learner/attempts/cmx6chifj00034rhgx3m4f4h9/result` (or click "View answers" in the UI when present).
  - **Expected:** Learner sees their submitted attempt answers/feedback (`200`), or no broken button is rendered.
  - **Actual:** Live `GET /api/v1/learner/attempts/:id/result` returns `404 {"error":{"code":"NOT_FOUND","message":"No such route"}}`, and `apps/web/src/services/api.ts` falls back to `"Something went wrong"` on non-JSON/unhandled errors. Note also `apps/api/src/modules/learning/learner.routes.ts` has `POST /attempts/:id/submit` but **no** `GET /attempts/:id/result` route, and `apps/web/src/components/ReportView.tsx` has no per-attempt answer-review modal/route.
  - **Owner:** Eugine Wema (`M4`, Curriculum/`assessments`) + Solomon Mutie (`M2`, Frontend) + Tito Kinyambu (`M3`, Backend API support); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Implement `GET /api/v1/learner/attempts/:id/result` (returning only the learner's own graded attempt responses & correctness, never exposing unanswered keys), wire the UI view, and add an integration test.
  - **Acceptance criteria:** Clicking "View answers" on a graded attempt loads the learner's responses and score (`200`), returns `404` for other learners' attempts, and is covered by automated tests.

- **K-02 [P1] No automatic back navigation / missing Back buttons**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/features/learner/Subjects.tsx`, `Assignments.tsx`, `Quests.tsx`, `Achievements.tsx`, `Challenges.tsx`, `Leaderboard.tsx`, `Dashboard.tsx`, and `apps/web/src/layouts/RoleLayout.tsx`.
  - **Expected:** Reliable browser/device back navigation and a visible `Back` button on child screens.
  - **Actual:** Only `LessonPlayer.tsx` (line 17) has a `← Back` link (hardcoded to `/learner/dashboard` instead of `navigate(-1)` with fallback); other child screens have no Back button.
  - **Owner:** Solomon Mutie (`M2`, Frontend — `apps/web`); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Add a shared `<BackButton />` component using `useNavigate(-1)` with a safe role-home fallback in `packages/ui` or `RoleLayout.tsx`.
  - **Acceptance criteria:** Browser back and visible on-screen Back button work consistently across all child and portal sub-pages.

- **K-03 [P1] Child-friendly UI palette, >= 48px touch targets, icons + audio**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/styles/index.css` (`--color-racing: #c8102e` red primary buttons, `min-h-11` = `44px` instead of `>= 48px`) and `packages/ui/src/index.tsx`.
  - **Expected:** Calm, cheerful palette (soft blue, sunny yellow, leafy green, warm coral), `>= 48px` touch targets, rounded shapes, icons + audio, high-contrast text.
  - **Actual:** Primary buttons use `#c8102e` (crimson/racing red) and `min-h-11` (`44px`), and child screens lack audio cues.
  - **Owner:** Solomon Mutie (`M2`, Frontend — `JQ-112`, `JQ-803`); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Update design tokens in `apps/web/src/styles/index.css` & `packages/ui` to the approved calm palette and `min-h-12` (`48px`) touch targets with >= 4.5:1 contrast.
  - **Acceptance criteria:** Palette tokens updated, all interactive controls `>= 48px`, contrast verified.

- **K-04 [P1] `/play` safety check (no external links, no ads, no free-text shared)**
  - **Status:** Partially fixed (Pass on lesson player content rules; `/play` route does not exist — lesson player is `/learner/lessons/:id`)
  - **Steps to reproduce:** Inspect `apps/web/src/app/App.tsx`, `apps/web/src/features/lessons/LessonPlayer.tsx`, `apps/web/src/features/ai/Tutor.tsx`, and `apps/web/src/features/learner/Leaderboard.tsx`.
  - **Expected:** `/play` (and lesson player) has zero ads, zero external links, and zero free-text shared between children.
  - **Actual:** No ads or external links exist on `/learner/lessons/:id`; `Tutor` redacts child names/emails/phones before calling AI (`mock` in prod) and never shares text with other users; `Leaderboard` is opt-in and pseudonymous. However, `/play` itself is not a defined route (`NotFound`).
  - **Owner:** Eugine Wema (`M4`, Curriculum/lesson player) + Wanjiku Kamande (`M5`, AI/`Tutor`); Reviewer: `M1`/`M3`
  - **Suggested fix:** Alias or clarify `/play` route if required by product spec, and keep external links/ads/shared free-text blocked in E2E tests.
  - **Acceptance criteria:** Automated test verifies zero external links, ads, or shared child free-text on play/lesson routes.

- **K-05 [P2] `/play` performance (< 300 KB, audio on demand, lazy images)**
  - **Status:** Confirmed (partial)
  - **Steps to reproduce:** Inspect `npm run build` output: `LessonPlayer` chunk is `8.37 kB` (`2.89 kB` gzip) + shell `231.27 kB` (`73.19 kB` gzip), total `< 300 KB`; however, no audio-on-demand (`preload="none"`) or `loading="lazy"` enforcement exists yet for media questions.
  - **Owner:** Solomon Mutie (`M2`, Frontend) + Eugine Wema (`M4`, Curriculum/lesson player); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Enforce `loading="lazy"` on `<img>` and `preload="none"` on `<audio>` in `QuestionInput.tsx`.
  - **Acceptance criteria:** Play bundle + route chunks remain `< 300 KB` gzipped and media only fetches on interaction/scroll.

- **K-06 [P2] Mobile hamburger menu covers ~3/4 of screen**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/styles/index.css` lines 1185–1202 (`.role-sidebar` has `width: min(18rem, 86vw)` — up to 86% of a 360px screen, with no backdrop overlay) and `apps/web/src/layouts/PublicLayout.tsx` line 66 (`w-full` menu).
  - **Expected:** Narrower slide-in drawer with explicit close control and click-outside backdrop overlay.
  - **Actual:** Portal sidebar takes up to `86vw` with no backdrop overlay; public mobile menu expands `w-full` inline.
  - **Owner:** Solomon Mutie (`M2`, Frontend — `apps/web`); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Narrow drawer (`max-width: 15rem` / `72vw` max, or compact slide-in), add semi-transparent backdrop overlay that closes on click, and keep explicit close button.
  - **Acceptance criteria:** Mobile drawer at 360px–375px leaves content visible behind an overlay and closes via button, Escape, or backdrop click.

---

#### Role 5: Tutor, Admin, Parent and Public Site

- **T-01 [P1] Add pagination (10–20/page, search/filter, lazy loading) to long pages**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/features/teacher/Dashboard.tsx`, `Assignments.tsx`, `ClassReports.tsx`, `apps/web/src/features/admin/Schools.tsx`, `ContentReports.tsx`. Only `AdminUsers` (`Users.tsx`) has pagination (`pageSize=10`).
  - **Owner:** Solomon Mutie (`M2`, Frontend — `apps/web`, with `M3` Tito Kinyambu for `B-07` APIs); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Add reusable `<Pagination />` component in `packages/ui` and wire to Classrooms, Assignments, Reports, and Schools.
  - **Acceptance criteria:** All list pages paginate at 10–20 items with search/filter and zero full-table dumps.

- **T-02 [P1] Back navigation across portals**
  - **Status:** Confirmed (shared with `K-02`)
  - **Owner:** Solomon Mutie (`M2`, Frontend — shared with `K-02`); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Add shared `<BackButton />` to sub-pages (`LearnerReportPage`, `ClassReports`, `Subjects`, etc.).

- **T-03 [P1] Consistent calm palette in `packages/ui`**
  - **Status:** Confirmed (shared with `K-03`)
  - **Owner:** Solomon Mutie (`M2`, Frontend — `JQ-112`, shared with `K-03`); Reviewer: `M1` Delmus Ogora

- **T-04 [P1] Notifications settings: unclear "Save preferences"**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/features/notifications/Notifications.tsx` lines 54–67.
  - **Expected:** Explain what each preference controls (e.g., *"Email me when an assignment is submitted"*), show clear confirmation, and hide section if nothing is configurable.
  - **Actual:** Shows only a single `"Receive in-app notifications"` checkbox and `"Save preferences"` button without explaining which events or channels it affects.
  - **Owner:** Solomon Mutie (`M2`, Frontend) + Tito Kinyambu (`M3`, Backend — `JQ-708`); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** List real channel/event toggles with plain descriptions, or hide preferences until multi-channel options (`B-05`) are wired.
  - **Acceptance criteria:** Each preference clearly states what triggers it and which channel it uses.

- **T-05 [P1] Admin data erasure requests show only "Mark as read"**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/api/src/modules/schools/schools.service.ts` lines 100–107 and `apps/web/src/features/notifications/Notifications.tsx` lines 86–90.
  - **Expected:** Dedicated Admin erasure queue with `Approve`, `Reject` (with reason), `Mark completed`, and `View details`.
  - **Actual:** Parent erasure requests arrive as plain notifications with only `"Mark as read"`; admins must manually search the user in `/admin/users` and click `Erase PII`.
  - **Owner:** Solomon Mutie (`M2`, Frontend) + Delmus Ogora (`M1`, Lead — `JQ-805`); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Build Admin Erasure Requests view wired to `B-03` status/action endpoints.
  - **Acceptance criteria:** Admin can view request details, approve, reject with reason, and mark completed from one queue.

- **T-06 [P1] Admin lacks UI actions to erase media, correct/archive curriculum, deactivate/delete users**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/features/admin/MediaLibrary.tsx`, `Curriculum.tsx`, and `Users.tsx`.
  - **Expected:** UI actions for media erasure, curriculum archive & correction, and user deactivation/deletion.
  - **Actual:** `Users.tsx` has `Erase PII` (no deactivate/reactivate); `Curriculum.tsx` only has `Import` and `Publish` (no Archive or Edit/Clone); `MediaLibrary.tsx` only has `Upload media` (no list or delete).
  - **Owner:** Solomon Mutie (`M2`, Frontend) + Tito Kinyambu (`M3`, Backend) + Eugine Wema (`M4`, Curriculum); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Add action controls once `B-04` endpoints exist, behind confirmation dialogs.
  - **Acceptance criteria:** Admin can perform all four operations with confirmation and audit feedback.

- **T-07 [P1] Parent dashboard: unclear consent/erasure scope, missing confirm & legal links**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/features/parent/Dashboard.tsx`.
  - **Expected:** Plain-language explanations, per-item consent list, confirmation dialog for consent/erasure, and links to Terms & Privacy.
  - **Actual:** Erasure has an inline confirm button (`Confirm erasure request`), but consent toggles immediately with no confirmation or explanation of what data is covered, and there are no links to Terms or Privacy.
  - **Owner:** Solomon Mutie (`M2`, Frontend) + Delmus Ogora (`M1`, Lead — `JQ-805`); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Add plain-language scope summary, granular consent list, confirmation modal, and footer/inline links to `/terms` and `/privacy`.
  - **Acceptance criteria:** Parent understands exact data covered before granting/withdrawing consent or requesting erasure.

- **T-08 [P2] Admin AI Management & Analytics show empty/stub pages**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/app/App.tsx` lines 193–194 and 208–209.
  - **Expected:** Hide unbuilt nav items or show a single clean `"Coming soon"` line, and document AI management purpose.
  - **Actual:** Sidebar shows `AI` and `Analytics` links leading to `<ComingSoon />` mentioning internal ticket IDs (`JQ-609`, `JQ-707`).
  - **Owner:** Solomon Mutie (`M2`, Frontend — hide stubs now); later Wanjiku Kamande (`M5`, `JQ-609`) & Eugine Wema (`M4`, `JQ-707`); Reviewer: `M1`/`M3`
  - **Suggested fix:** Remove `/admin/ai-management` and `/admin/analytics` from admin sidebar links until built.
  - **Acceptance criteria:** No dead/stub links in admin sidebar.

- **T-09 [P2] Public nav: remove dropdowns, separate FAQ, move "who it is for" to About, standalone Privacy & Terms**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/layouts/PublicLayout.tsx` lines 6–16, 71–72, 122, 129, and `apps/web/src/features/public/Home.tsx` line 78 (`<RoleGuide />`), `About.tsx` line 74 (`#faq`).
  - **Expected:** Flat links (`Home`, `About`, `FAQ`, `Contact`, `Login`), standalone `/faq` page, "Who it is for" moved to About, standalone `/privacy` and `/terms` pages linked in footer.
  - **Actual:** `PublicLayout` uses `Explore` (3 items) and `About` (4 items) dropdowns; `RoleGuide` is on `Home`; FAQ is `#faq` inside `About`; no `/privacy` or `/terms` routes exist.
  - **Owner:** Solomon Mutie (`M2`, Frontend, with `M1` Delmus Ogora for Privacy/Terms); Reviewer: `M1`/`M3`
  - **Suggested fix:** Flatten top nav, add `/faq`, `/privacy`, `/terms` routes, move `<RoleGuide />` to `About.tsx`, link `/privacy` and `/terms` in footer.
  - **Acceptance criteria:** Zero dropdowns in public header; `/faq`, `/privacy`, and `/terms` render standalone pages.

- **T-10 [P1] Contact form: only Name, Phone, Message; remove options & "Copy message"**
  - **Status:** Confirmed
  - **Steps to reproduce:** Inspect `apps/web/src/features/public/Contact.tsx` lines 87–128.
  - **Expected:** Fields `Name`, `Phone`, `Message` only (no `I am a…` or `Topic` dropdowns), visible `Send` button, no `Copy message` button, clear success state.
  - **Actual:** `Send message` button now exists (`JQ-710`), **but** form still requires `I am a…` and `Topic` dropdowns, lacks `Name` and `Phone` fields, and still displays the `Copy message` button.
  - **Owner:** Solomon Mutie (`M2`, Frontend) + Delmus Ogora (`M1`, Lead — `JQ-710`); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Update `Contact.tsx` and `contactMessageSchema` to `name`, `phone`, `message`, remove `Copy message`, keep success confirmation.
  - **Acceptance criteria:** Contact form has only Name, Phone, Message + Send button, and shows a clear confirmation on submit.

- **T-11 [P2] Mobile hamburger menu**
  - **Status:** Confirmed (shared with `K-06`)
  - **Owner:** Solomon Mutie (`M2`, Frontend — shared with `K-06`); Reviewer: `M1` Delmus Ogora

#### Newly Discovered Regressions / Issues

- **N-01 [P1] Regression: `JQ-208` Admin Content Approval UI reverted to stub**
  - **Status:** Confirmed
  - **Steps to reproduce:** Compare `f0a0f3e` vs `dadce91` / `HEAD`: inspect `apps/web/src/app/App.tsx` lines 187–210 and `apps/api/src/modules/curriculum/curriculum.routes.ts` lines 18–25.
  - **Expected:** `/admin/content` renders `AdminContentApproval` wired to `GET /admin/curriculum/lessons` and `POST /admin/curriculum/lessons/:id/review`.
  - **Actual:** `dadce91` deleted `apps/web/src/features/admin/ContentApproval.tsx` and reverted `/admin/content` in `App.tsx` to `<ComingSoon />`, leaving `AdminCurriculum` unable to approve draft lessons before publishing.
  - **Owner:** Eugine Wema (`M4`, Curriculum — `JQ-208`) + Solomon Mutie (`M2`, Frontend); Reviewer: `M3` Tito Kinyambu
  - **Suggested fix:** Restore `ContentApproval.tsx` and the `/admin/content` route & sidebar link in `App.tsx`.
  - **Acceptance criteria:** Admin can review/approve/reject draft lessons from `/admin/content` before publishing.

- **N-02 [P2] ESLint warning in `Notifications.tsx`**
  - **Status:** Confirmed
  - **Steps to reproduce:** Run `npm run lint`.
  - **Expected:** Zero ESLint warnings/errors.
  - **Actual:** `apps/web/src/features/notifications/Notifications.tsx:27:6` emits `react-hooks/exhaustive-deps` warning (`Missing dependency: 'data'`).
  - **Owner:** Solomon Mutie (`M2`, Frontend) / Wanjiku Kamande (`M5`, author of `d21c19c`); Reviewer: `M1` Delmus Ogora
  - **Suggested fix:** Restore the `data?.inAppEnabled` dependency handling from `d21c19c`.
  - **Acceptance criteria:** `npm run lint` exits 0 with 0 warnings.

---

### 4. Non-Negotiables Table

| Non-Negotiable | Status | Evidence |
|---|---|---|
| **Performance:** First load < 3s on throttled 3G & budget Android; activity bundles < ~300 KB; audio on demand (note Render cold-start separately) | **Partial / Fail on cold start & media** | Route-split shell is `231.27 kB` raw / **`73.19 kB` gzip** (live `75,004 B` Brotli) + CSS `9.65 kB` gzip; `LessonPlayer` chunk is `2.89 kB` gzip (`< 300 KB` met). **However**, Render free/starter cold start measured **`31.6 s`** on first request (`GET /`, `200`), warm `/api/v1/health` took `9.99 s` on first hit after cold wake, no image/audio KB compression or `preload="none"` audio enforcement, and no mobile Lighthouse run in CI. |
| **Language:** Every instruction in English and Kiswahili text; audio for PP1 to Grade 2 | **Fail** | `prisma/seed/content/grade1-demo.json` and live `/api/v1/learner/curriculum` contain **English-only** demo Grade 1 text with **zero** Kiswahili instructions and **zero** audio items for PP1–Grade 2. |
| **Child safety:** No ads, no external links on `/play`, no free-text from children shared with others | **Pass (with route note)** | No ads or external links in `LessonPlayer.tsx` or `QuestionInput.tsx`; AI `Tutor` redacts PII and uses `mock` in prod; `Leaderboard` is opt-in & pseudonymous (`JQ-509`). Note: play route is `/learner/lessons/:id` (`/play` is unmapped). |
| **Compliance (Kenya DPA 2019):** Consent, minimal data, deletion on request | **Partial** | Argon2id password hashing, no child self-signup, parent consent toggle (`GuardianRelationship`), 90-day contact retention + purge, and `eraseUserData` + `DPIA` doc (`JQ-805`) exist. **Gaps:** no standalone Privacy Policy / Terms (`C-03`), no granular/versioned consent history (`B-06`), no tracked erasure request status workflow (`B-03`, `T-05`), and legal DPO sign-off in `CHILD_DATA_PROTECTION_DPIA.md` is still pending. |

---

### 5. Fix Order

1. **Phase 1 — Blockers:** `K-01` (broken "View answers" / missing `GET /learner/attempts/:id/result`), `B-01` (already Argon2id — confirm sign-off), `B-02 + T-10` (Contact fields `name`/`phone`/`message`, remove copy button, admin email), `P-01` (configure Render media storage or disable upload with 1-line notice), `N-01` (restore `JQ-208` `/admin/content` UI).
2. **Phase 2 — Compliance & Trust:** `B-03`, `B-06`, `T-05`, `B-04 + T-06`, `T-07`, `C-02`, `C-03`, `B-05 + T-04`.
3. **Phase 3 — Core UX:** `K-02 + T-02`, `B-07 + T-01`, `K-03 + T-03`, `C-01`, `K-06 + T-11`, `T-09`, `C-04`, `K-04`.
4. **Phase 4 — Performance & Polish:** `P-02`, `K-05`, `P-03`, `C-05`, `C-06`, `N-02`.
5. **Phase 5 — Not Built:** Hide `B-08` / `T-08` (`JQ-609`, `JQ-707`) from admin navigation now; build later.

### 5.1 Team Progress & Assigned Fixes (per [TEAM_ALLOCATION.md](file:///c:/Users/pc/OneDrive/Documents/jifunze-quest/docs/TEAM_ALLOCATION.md))

| Member | Slot & Role | Done / In Progress (in `backlog.csv` & repo) | Assigned QA Fixes & Suggested Actions |
|---|---|---|---|
| **Delmus Ogora** | `M1` Lead | **Done:** `JQ-107` (paginated user search), `JQ-211` (stable activity ID), `JQ-509` (opt-in leaderboard), `JQ-710` (contact inbox + 90-day retention). **In progress:** `JQ-110`, `JQ-507`, `JQ-612`, `JQ-801`, `JQ-805`, `JQ-808`, `JQ-809`. | **P0/P1:** `B-02` (add admin email + align contact schema to `name`/`phone`/`message`), `B-03` + `B-06` (tracked `ErasureRequest` workflow + append-only `ConsentRecord` with `policyVersion`), `C-02` + `C-03` (Kenya DPA 2019 Privacy Policy, Terms, and plain-language parent consent/erasure copy), `P-01` + `P-04` (Render S3 & SMTP env vars), `B-07` (pagination API contracts), plus dual PR review on migrations/auth/child-data. |
| **Solomon Mutie** | `M2` Frontend | **Done:** `JQ-109` (learner school-ID sign-in), `JQ-111` (error reference IDs), `JQ-112` (`packages/ui`), `JQ-409` (retake UI), `JQ-702`, `JQ-703`, `JQ-704`, `JQ-705`, `JQ-802`, `JQ-803` (lazy routes + 360px E2E). **In progress:** `JQ-807`. | **P0/P1:** `K-01` (wire "View answers" UI once backend route exists), `T-10` (Contact form `Name`/`Phone`/`Message`, remove `Copy message`), `N-01` (restore `/admin/content` `JQ-208` UI), `K-02`/`T-02` (`<BackButton />`), `K-03`/`T-03` (calm palette + `48px` touch targets), `T-01` (pagination UI), `T-04`, `T-05`, `T-06`, `T-07`, `K-06`/`T-11` (narrower mobile drawer + overlay), `T-08` (hide stubs), `T-09` (flat public nav + `/faq`, `/privacy`, `/terms`), `N-02` (`Notifications.tsx` hook warning). |
| **Tito Kinyambu** | `M3` Backend | **Done:** `JQ-409` (retake backend), `JQ-703` (assignments), plus core `auth`/`schools`/`media`/`notifications` routes. **Remaining (`To do`):** `JQ-105`, `JQ-106`, `JQ-108`, `JQ-304`, `JQ-305`, `JQ-408`, `JQ-701`, `JQ-708`, `JQ-806` (note several have working implementations in `apps/api` awaiting `backlog.csv` sync). | **P0/P1:** `P-01` (Render S3 bucket config + `DELETE /admin/media/:id`), `K-01` (`GET /learner/attempts/:id/result` endpoint), `B-03` (`ErasureRequest` endpoints + media cleanup), `B-04` (user deactivate/reactivate, media delete, curriculum archive), `B-05` + `P-04` (typed `Notification` + channel preferences + triggers), `B-06` (`ConsentRecord` endpoint), `B-07` (pagination on classrooms/assignments/reports). |
| **Eugine Wema** | `M4` Curriculum + QA & DevOps | **Built (backend) / Regressed (UI):** `JQ-208` backend routes/service/tests (`f0a0f3e`), `backlog.csv` still `To do` because `dadce91` reverted `ContentApproval.tsx`. **Remaining (`To do`):** `JQ-206`, `JQ-209`, `JQ-210`, `JQ-309`, `JQ-310`, `JQ-707`, `JQ-804`. | **P1/P2:** `N-01` (restore `ContentApproval.tsx` for `JQ-208`), `K-01` (attempt result payload in `assessments`), `B-04` (curriculum archive & draft-clone/edit), `C-01` (microcopy sheet), `C-04` + `C-06` (EN+SW language audit, PP1–Grade 2 audio, KICD `JQ-209` verification), `K-04`/`K-05` (lesson player media lazy/on-demand + `/play` route check), `P-03` (Lighthouse CI budget check), `B-08` (`JQ-707` analytics later). |
| **Wanjiku Kamande** | `M5` AI & Gamification | **Done:** `JQ-505` (quests), `JQ-506` (badges), `JQ-508` (challenges), `JQ-610` (AI safety test set), `JQ-611` (AI limits & costs). **Built / Waiting:** `JQ-607` (lesson summaries, waiting on `JQ-605`). **Remaining (`To do`):** `JQ-605`, `JQ-608`, `JQ-609`. | **P1–P3:** `K-04` (ensure `Tutor` AI safety/no external links stay intact), `N-02` (clean up `Notifications.tsx` `useEffect` warning from `d21c19c`), `B-08` (`JQ-609` AI management & publish approved drafts once `JQ-605` & `JQ-612` complete). |

---

### 6. Open Questions

1. **Password hashing (`B-01`):** Backend already uses `Argon2id` (`@node-rs/argon2`) with per-password salt. Should we keep `Argon2id` (recommended) or is `bcrypt` strictly required by policy?
2. **Play route (`K-04` / `K-05`):** Should `/play` be added as a route/alias to the learner lesson player, or is `/learner/lessons/:id` the canonical URL?
3. **SMS notifications (`P-04`):** Is SMS required for Release 1, or are in-app + SMTP email sufficient for Phase 2?
4. **Render cold-start (`Non-negotiables`):** Will production/staging upgrade from the sleeping Render tier to eliminate the ~31s cold start, or should an external uptime/health ping be noted?
5. **Media storage vendor (`P-01`):** Which S3-compatible provider (AWS S3, Cloudflare R2, Supabase Storage) will be provisioned for Render?

---

## 2026-12-02 — Earlier QA Review Inputs

Preserved from [QA_INPUTS.md](file:///c:/Users/pc/OneDrive/Documents/jifunze-quest/docs/reviews/QA_INPUTS.md):
- Performance & Media: Pagination and lazy loading; file compression to KB.
- Notifications: Define notification origin and delivery path to users.
- Public Navigation & IA: Reduce mobile hamburger menu to 3/4; remove unnecessary 4-item dropdowns; separate FAQ page; move "Who it is for" from Explore to About.
- Contact Form: `Name`, `Phone`, `Message` only (no select options); clarify inquiry destination; visible Send button; remove "Copy message" fallback.
- Security: Clarify backend password hashing (`bcrypt` vs `argon2`).
- Legal: Standalone Privacy Policy and Terms pages.
