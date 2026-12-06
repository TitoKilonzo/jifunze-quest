# Capstone Submission Packet (Google Doc Template)

Copy the sections below into your team's Google Doc submission and replace the GitHub repository link placeholder if needed.

---

## 1. Project Identity & SDG Alignment

- **Project Name:** Jifunze Quest
- **Tagline:** *Learn. Play. Discover. Grow.* — Gamified CBC Learning Platform (Grades 1–9)
- **Primary UN SDG:** **SDG 4 — Quality Education** (inclusive, equitable quality education and lifelong learning opportunities for primary & junior secondary learners)
- **Secondary UN SDG:** **SDG 10 — Reduced Inequalities** (school-ID access without personal emails, low-bandwidth route splitting, read-aloud accessibility, and strict child-data privacy)
- **Advanced Feature:** **AI Tutor & Teacher Question Assistant (with Safety, Consent & Rate-Limit Guardrails)**

---

## 2. Required Links

- **GitHub Repository:** `https://github.com/TitoKilonzo/jifunze-quest`
- **Live Deployed Application (Frontend & Backend):** [https://jifunze-quest.onrender.com](https://jifunze-quest.onrender.com)
- **Live Backend Health Endpoint:** [https://jifunze-quest.onrender.com/api/v1/health](https://jifunze-quest.onrender.com/api/v1/health)
- **README Summary:** See [`README.md`](../README.md)
- **Deployment Documentation:** See [`DEPLOYMENT.md`](../DEPLOYMENT.md)
- **Individual Contributions Log:** See [`CONTRIBUTIONS.md`](../CONTRIBUTIONS.md)

### Demo Credentials (Sandbox Evaluation)

Password for all accounts: `Jifunze@123`

- **Learner:** `learner@jifunze.ac.ke` (or School ID `JQ-G1-001`)
- **Teacher:** `teacher@jifunze.ac.ke`
- **Parent:** `parent@jifunze.ac.ke`
- **Admin:** `admin@jifunze.ac.ke`

---

## 3. Test Suite Summary

- **Framework & Locations:**
  - **Unit & API Integration Tests (Vitest + Supertest):** `apps/api/tests/*.test.ts` (32 files total)
  - **End-to-End Browser Tests (Playwright):** `e2e/*.spec.ts` (8 spec files covering public flows, learner subjects, parent-child consent, teacher reports, 360px low-bandwidth accessibility, Release 1 journey, and 3D world fallback)
- **High-Risk Logic Covered:**
  - AI prompt-injection, leetspeak/spaced-letter normalization, PII redaction, and output moderation (`apps/api/tests/ai-safety.test.ts`, `ai-safety-cases.ts`)
  - Concurrency-safe AI daily quota enforcement (`apps/api/tests/ai-limits.test.ts`)
  - Teacher AI Assistant PII scrubbing and role isolation (`apps/api/tests/teacher-assistant.test.ts`, `teacher-assistant.integration.test.ts`)
  - AI draft review & versioned curriculum publish guard (`apps/api/tests/ai-publish.test.ts`, `ai-publish.integration.test.ts`)
  - RBAC authorization, registration privacy, consent policy enforcement, assessment scoring integrity, cross-version XP deduplication, and security headers (`authz.unit.test.ts`, `consent-policy.test.ts`, `integrity.test.ts`, `security-headers.test.ts`)
- **Verification Commands:**
  - `npm test` — executes the 21 unit suites (`186` passing tests without requiring PostgreSQL; plus 9 DB integration suites and `journey.test.ts` when `DATABASE_URL` is configured)
  - `npm run test:e2e` — executes all 8 Playwright E2E browser specs

---

## 4. 5–7 Minute Demo Walkthrough Summary

See the full timed script in [`docs/CAPSTONE_DEMO_SCRIPT.md`](./CAPSTONE_DEMO_SCRIPT.md):
1. **0:00 – 1:00:** SDG 4 & SDG 10 problem statement + live `/home` Grade explorer and 3D Quest Island.
2. **1:00 – 2:30:** Learner workspace, interactive CBC lesson & assessment scoring, plus Parent granular consent opt-in.
3. **2:30 – 4:45 (Advanced Feature):**
   - Learner AI Tutor gated by parental `ai_tutor` consent, input/output moderation, PII redaction, and advisory-locked rate limits.
   - Teacher AI Assistant (`/teacher/assistant`) scrubbing classroom learner names automatically.
   - Admin AI Management (`/admin/ai-management`) generating, reviewing, and staging approved question drafts into draft curriculum versions.
4. **4:45 – 6:00:** Modular architecture, automated test coverage, and Render production deployment.

---

## 5. Individual Contribution Logs

*(Summarized from [`CONTRIBUTIONS.md`](../CONTRIBUTIONS.md))*

- **Delmus Ogora (`@DELMUS1M` — Team Lead):** Modular architecture, Prisma schema & migration standards, OpenAPI & ADRs, paginated admin user search & PII erasure (`JQ-107`, `JQ-805`), cross-version `stableKey` XP deduplication (`JQ-211`), opt-in leaderboard (`JQ-509`), contact inbox (`JQ-710`), deployment runbooks (`JQ-801`), and dual PR reviews.
- **Solomon Mutie (`@mutiesolomwi-stack` — Frontend Lead):** Shared UI library (`@jq/ui`), calm high-contrast design tokens, responsive `PublicLayout` / `RoleLayout`, Learner/Teacher/Parent/Admin screens (`JQ-702`–`JQ-705`), school-ID login (`JQ-109`), 3D Quest World (`Three.js`), Read-Aloud speech support, route-splitting, and 360px mobile accessibility E2E checks (`JQ-802`, `JQ-803`).
- **Tito Kinyambu (`@TitoKilonzo` — Backend Lead):** Argon2id auth, HTTP-only sessions, CSRF/origin validation, RBAC guards, school/classroom/guardian APIs, private S3 presigned media service, notifications & preferences, retake controls backend, and dual security PR reviews.
- **Eugine Wema (`@wemaE` — Curriculum & QA/DevOps Lead):** Curriculum JSON importer, versioned publishing, per-lesson second-person content approval (`JQ-208`), Grade 1 CBC demo content, multi-type question & server scoring engine, CI workflow (`.github/workflows/ci.yml`), QA readiness audits (`docs/QA.md`), and Vitest/Playwright test suites.
- **Wanjiku Kamande (`@WanjikuK60` — AI & Gamification Lead):** Multi-provider AI registry & fallback orchestrator, rule-based safety moderation & PII redaction (`safety.ts`), advisory-locked daily AI limits (`limits.ts`), Learner AI Tutor, Teacher AI Assistant, AI lesson summarizer & question draft workflow (`AiManagement.tsx`), plus badges, quests, challenges, live quizzes, and `3+` mastery tracking.

---

## 6. Submission Readiness Checklist (Before Turning In)

- [ ] Verify GitHub repository is up to date with `README.md`, `DEPLOYMENT.md`, `CONTRIBUTIONS.md`, and screenshot assets under `docs/screenshots/`.
- [ ] Verify `https://jifunze-quest.onrender.com` is awake, serves the latest commit, and has demo/seeded data matching `README.md`.
- [ ] Confirm multi-contributor commit history and reviewed PRs into `main` are visible on GitHub.
- [ ] Paste this packet into your shared Google Doc and verify "Anyone with the link can view".
- [ ] Each team member submits their **private peer evaluation** (1–5 rating + comment per teammate) separately per course instructions.
