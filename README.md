# Jifunze Quest

**Learn. Play. Discover. Grow.** A web-first, gamified Competency-Based Curriculum (CBC) learning platform for Grades 1–9, designed for safe school and home use.

---

## Live Deployment & Demo

- **Live Application (Frontend + API):** [https://jifunze-quest.onrender.com](https://jifunze-quest.onrender.com)
- **API Health Check:** [https://jifunze-quest.onrender.com/api/v1/health](https://jifunze-quest.onrender.com/api/v1/health)

### Demo Accounts (Sandbox / Evaluation)

Password for all demo accounts: `Jifunze@123`

| Role | Email / School ID | Portal |
|---|---|---|
| **Learner** | `learner@jifunze.ac.ke` or `JQ-G1-001` | `/learner/dashboard` |
| **Teacher** | `teacher@jifunze.ac.ke` | `/teacher/dashboard` |
| **Parent / Guardian** | `parent@jifunze.ac.ke` | `/parent/dashboard` |
| **Administrator** | `admin@jifunze.ac.ke` | `/admin/curriculum` |

> Demo credentials are strictly for isolated evaluation/staging environments and are never seeded when `NODE_ENV=production`.

---

## UN SDG Alignment

- **SDG 4 — Quality Education:** Delivers structured, interactive CBC lessons, formative assessments, practical evidence tracking, and cross-version mastery progression for primary and junior school learners (Grades 1–9), alongside bilingual English/Kiswahili lesson content and read-aloud accessibility.
- **SDG 10 — Reduced Inequalities:** Engineered with low-bandwidth route-splitting (`apps/web`), accessible `>= 48px` touch targets, child-safe defaults (no ads, no external tracking, pseudonymous opt-in leaderboards), and school-issued ID sign-in so learners without personal email addresses can participate equally.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend (`apps/web`)** | React 18, TypeScript, Vite 6, React Router 7, Tailwind CSS 4, Three.js / React Three Fiber (`QuestWorld` 3D island) |
| **Backend (`apps/api`)** | Node.js 22, Express 5, TypeScript (`tsx`), Zod, Argon2id (`@node-rs/argon2`), Helmet, Express Rate Limit |
| **Database & ORM (`prisma/`)** | PostgreSQL 16, Prisma 7 (`@prisma/adapter-pg`) with automatic in-memory mock fallback for local preview without a DB |
| **Shared Packages (`packages/`)** | `@jq/shared-types`, `@jq/validation` (Zod schemas), `@jq/ui` |
| **AI Governance (`apps/api/src/modules/ai`)** | Multi-provider registry (`mock` + OpenAI-compatible slots A/B/C), fallback orchestrator, rule-based safety filter, advisory-locked quotas |
| **Testing & Quality** | Vitest + Supertest (`apps/api/tests/*.test.ts`), Playwright (`e2e/*.spec.ts`), ESLint 9, TypeScript strict checks |

---

## Core Features

- **Public Explorer (`/home`, `/about`, `/faq`, `/contact`):** Interactive Grade/Subject browser, no-login sample practice question, 3D Quest Island preview, and rate-limited contact form with 90-day retention.
- **Learner Workspace (`/learner/*`):** 3D Quest World navigation, lesson player with Web Speech read-aloud, interactive assessments (multiple choice, matching, ordering, image/audio), cross-version deduplicated XP ledger, badges, quests, classroom challenges, opt-in pseudonymous leaderboard, and AI Lesson Helper.
- **Teacher Workspace (`/teacher/*`):** Classroom roster search & pagination, assignments, classroom challenges, live classroom quizzes, class & individual learner mastery reports (`3+` evidence rule), practical evidence recording, retake grants, and privacy-preserving AI Assistant.
- **Parent / Guardian Workspace (`/parent/*`):** Child progress visibility, granular opt-in consent toggles (`learning_progress`, `assessment_results`, `teacher_feedback`, `ai_tutor`), and data erasure requests aligned with Kenya DPA 2019 principles.
- **Admin Workspace (`/admin/*`):** Curriculum JSON import & versioned publishing, second-person per-lesson content approval, AI Management & draft review, school & user directory with PII erasure, S3 media library, and moderation/contact inboxes.

---

## Advanced Feature: AI Tutor & Teacher Question Assistant (with Safety & Rate-Limit Guardrails)

Our chosen capstone advanced feature is an **end-to-end child-safe AI orchestration pipeline** spanning Learner tutoring, Teacher lesson-planning assistance, and Admin question-draft governance:

1. **Consent & Feature Gating:** Learner tutoring (`POST /api/v1/learner/lessons/:id/tutor`) is blocked unless both `AI_TUTOR_ENABLED=true` and the learner's parent/guardian has explicitly opted into the `ai_tutor` consent purpose (`consent-policy.ts`).
2. **Input & Output Safety Guardrails (`apps/api/src/modules/ai/safety.ts`):**
   - Normalizes leetspeak, accents, zero-width characters, and spaced-out spelling (`"k i l l"` / `"w a n t  t o  d i e"`).
   - Blocks self-harm, sexual content, violence, hate speech, drugs/weapons, prompt-injection attempts, personal-info sharing, unsafe adult/off-platform contact cues, and system-prompt leaks.
   - Redacts emails, phone numbers, and known learner/teacher names **before** prompts leave the platform (`redact()` and `prepareTeacherRequest()`).
3. **Concurrency-Safe Hard Rate Limits (`apps/api/src/modules/ai/limits.ts`):**
   - Uses a PostgreSQL transaction advisory lock (`pg_advisory_xact_lock`) to reserve a daily slot *before* calling any provider, preventing parallel-request race conditions against per-user (`20/day`) and platform (`500/day`) caps, and rolls back failed slots.
4. **Teacher Assistant & Human-Reviewed Question Drafts (`teacher-assistant.routes.ts`, `ai-publish.service.ts`):**
   - Teachers access `/teacher/assistant` to plan CBC classroom activities while automatically stripping enrolled learners' names from prompts; answers are never persisted.
   - Admins generate practice question drafts and lesson summaries in `/admin/ai-management`, review (`APPROVED` / `REJECTED`), and promote approved drafts into a **draft** curriculum version that still requires per-lesson human approval before reaching learners.
5. **Multi-Provider Routing & Cost Visibility (`orchestrator.ts`, `pricing.ts`):**
   - Routes requests across configured providers (`mock` or OpenAI-compatible slots) with automatic fallback, prompt version tracking, and 30-day token/cost reporting.

---

## Screenshots

### Public Landing & 3D Quest Island
![Public landing page and 3D Quest Island](docs/screenshots/home.png)

### Learner Dashboard
![Learner dashboard](docs/screenshots/learner-dashboard.png)

### Lesson Player & Guardrailed AI Tutor
![Lesson player with interactive activities and AI Tutor](docs/screenshots/lesson-player-tutor.png)

### Teacher AI Assistant
![Teacher AI assistant with learner PII redaction notice](docs/screenshots/teacher-assistant.png)

### Admin AI Management & Draft Review
![Admin AI management usage report and question draft generator](docs/screenshots/admin-ai-management.png)

---

## Local Setup & Commands

### Prerequisites

- **Node.js** `>= 22.12.0` and **npm**
- **PostgreSQL 16** (optional for quick UI/API preview—when `DATABASE_URL` is omitted, `apps/api` boots with a seeded in-memory mock store)

### Run Locally

```bash
cp .env.example .env
npm ci
npm run db:generate
```

**With PostgreSQL (recommended for full DB persistence & integration tests):**

```bash
docker compose up -d
# Set DATABASE_URL in .env, e.g. postgresql://jq:jq_local_dev@127.0.0.1:5432/jifunze_quest
npm run db:migrate
npm run db:seed
npm run dev
```

**Quick Preview Mode (without local PostgreSQL):**

```bash
npm run dev   # serves apps/web + apps/api on http://localhost:3000 using the seeded mock store
```

### Verification & Testing

The repository keeps its existing Vitest unit/integration suite (`apps/api/tests/*.test.ts`) and Playwright browser suite (`e2e/*.spec.ts`):

```bash
npm run lint        # ESLint across all workspaces
npm run typecheck   # TypeScript checks for apps/api and apps/web
npm test            # Runs Vitest suite (21 unit test files without DB; +9 integration files when DATABASE_URL is set)
npm run build       # Prisma generate + Vite production build + API typecheck
npm run test:e2e    # Playwright end-to-end browser specs (requires Chromium)
```

---

## Project Layout & Capstone Docs

```text
apps/api/               Express 5 + TypeScript modular backend (src/modules/<domain>)
apps/web/               React 18 + Tailwind CSS + Three.js frontend
packages/               Shared types (@jq/shared-types), Zod schemas (@jq/validation), UI (@jq/ui)
prisma/                 Prisma schema, SQL migrations, bootstrap & Grade 1 demo seed
apps/api/tests/         Vitest unit & integration test suites
e2e/                    Playwright end-to-end browser tests
DEPLOYMENT.md           Production/staging deployment guide & resolved issues
CONTRIBUTIONS.md        Individual team member contribution logs
docs/                   Architecture ADRs, ERD, OpenAPI spec, security DPIA, demo script & submission packet
```

- [Deployment Guide](./DEPLOYMENT.md)
- [Team Contributions](./CONTRIBUTIONS.md)
- [Capstone Demo Script (5–7 min)](./docs/CAPSTONE_DEMO_SCRIPT.md)
- [Capstone Google Doc Submission Packet](./docs/CAPSTONE_SUBMISSION_PACKET.md)
