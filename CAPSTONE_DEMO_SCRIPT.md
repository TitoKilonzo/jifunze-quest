# Jifunze Quest — 5–7 Minute Capstone Demo Script & Slide Outline

**Total Target Time:** 6 minutes (leaves ~1 minute buffer within the 5–7 minute window)  
**Live URL:** [https://jifunze-quest.onrender.com](https://jifunze-quest.onrender.com)  
**Advanced Feature Spotlight:** AI Tutor & Teacher Question Assistant (with Safety & Rate-Limit Guardrails)

---

## Slide & Walkthrough Breakdown

### 1. Problem, SDG Alignment & Solution (0:00 – 1:00)
- **Hook:** Many primary/junior learners lack safe, curriculum-aligned digital practice outside school, while teachers spend hours drafting CBC exercises and parents worry about children's privacy online.
- **UN SDG Alignment:**
  - **SDG 4 (Quality Education):** Interactive Grades 1–9 CBC lessons, mastery evidence tracking, and bilingual English/Kiswahili support.
  - **SDG 10 (Reduced Inequalities):** School-ID sign-in (no personal email needed for kids), low-bandwidth code-split frontend, Web Speech read-aloud, and >=48px touch targets.
- **Live Screen (`/home`):** Show the Public Home page, interactive Grade/Subject explorer, 3D Quest Island mascot, and no-login sample practice question.

### 2. Core Learner & Parent Experience (1:00 – 2:30)
- **Learner Flow (`learner@jifunze.ac.ke` / `JQ-G1-001`, password `Jifunze@123`):**
  1. Sign in and show `/learner/dashboard` (XP, level, quests, 3D Quest World).
  2. Open **Subjects -> Grade 1 Environmental Activities -> Cleaning My Body** (`/learner/lessons/...`).
  3. Point out read-aloud (`Listen to lesson`), interactive mini-game/matching/quiz activities, and server-side scoring with cross-version XP deduplication.
- **Parent Governance (`parent@jifunze.ac.ke`):**
  1. Briefly show `/parent/dashboard` highlighting granular consent toggles (`learning_progress`, `assessment_results`, `teacher_feedback`, `ai_tutor`) and data erasure request controls aligned with Kenya DPA 2019.
  2. Toggle `ai_tutor` consent ON (if not already enabled) to demonstrate explicit guardian opt-in before AI features unlock for a child.

### 3. Advanced Feature Deep Dive: Child-Safe AI Tutor & Teacher Assistant (2:30 – 4:45)
- **Part A — Guardrailed Learner AI Tutor (`/learner/lessons/:id`):**
  - Show the **"Ask the lesson helper"** card inside the lesson player.
  - Explain the 3-layer guardrail pipeline:
    1. **Consent & Feature Gate:** Requires `AI_TUTOR_ENABLED=true` AND parent `ai_tutor` consent.
    2. **Pre- & Post-Moderation + PII Redaction (`safety.ts`):** Normalizes leetspeak/spaced letters (`k i l l`), blocks self-harm, unsafe content, prompt injection, and personal-info sharing, and redacts the learner's name/email/phone before any provider call.
    3. **Concurrency-Safe Daily Quotas (`limits.ts`):** Uses PostgreSQL `pg_advisory_xact_lock` to reserve daily slots (`20/user`, `500/platform`) *before* provider execution so parallel requests cannot bypass caps.
  - Submit a lesson question live (and optionally show a blocked PII/off-topic prompt returning a safe fallback telling the child to ask a teacher or parent).

- **Part B — Privacy-Preserving Teacher AI Assistant (`/teacher/assistant`):**
  - Sign in as `teacher@jifunze.ac.ke` -> navigate to **AI assistant** (`/teacher/assistant`).
  - Ask for a 10-minute Grade 1 hygiene starter activity.
  - Highlight that `prepareTeacherRequest()` automatically strips every enrolled learner's name in that teacher's classrooms before leaving the server, and replies are ephemeral (never stored).

- **Part C — Human-in-the-Loop Admin AI Governance (`/admin/ai-management`):**
  - Sign in as `admin@jifunze.ac.ke` -> open **AI Management**.
  - Show 30-day usage/cost monitoring, generate a practice question draft for a learning outcome, approve/reject drafts, and explain how approved drafts only create a **new draft curriculum version** requiring per-lesson approval before publishing.

### 4. Architecture, Testing & Deployment Reliability (4:45 – 6:00)
- **Architecture:** Modular Express 5 + TypeScript API (`apps/api`), React 18 + Tailwind + Three.js (`apps/web`), shared Zod validation (`@jq/validation`), PostgreSQL 16 + Prisma 7.
- **Testing Rigor:**
  - `npm test` runs **21 Vitest unit test suites (186 tests)** covering the riskiest logic without requiring a DB (AI safety moderation & adversarial cases, AI daily limit rules, scoring integrity, RBAC authz, guardian consent policies, badges/quests, cross-version XP).
  - Plus **9 integration suites** (`*.integration.test.ts`) and **8 Playwright E2E browser specs** (`e2e/*.spec.ts`).
- **Wrap-Up:** Point to live deployment on Render (`https://jifunze-quest.onrender.com`), `README.md`, `DEPLOYMENT.md`, and `CONTRIBUTIONS.md`.
