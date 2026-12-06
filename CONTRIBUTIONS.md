# Team Contributions — Jifunze Quest

This file documents the individual contributions of all five team members (see [`docs/TEAM_ALLOCATION.md`](./docs/TEAM_ALLOCATION.md) and [`CONTRIBUTORS.md`](./CONTRIBUTORS.md)).

---

## 1. Delmus Ogora (`@DELMUS1M`) — Team Lead & Architecture / Security Lead
- **Architecture & Governance:** Designed the modular monolith architecture (`apps/api/src/modules/*`), Prisma schema & migration standards (`prisma/schema.prisma`), OpenAPI contracts (`docs/api/openapi.yaml`), and Architecture Decision Records (`docs/adr/`).
- **Identity, Cross-Version Integrity & Privacy:** Built paginated admin user directory & PII erasure (`JQ-107`, `users.service.ts`), cross-version `stableKey` activity identity & deduplicated XP ledger (`JQ-211`), opt-in pseudonymous leaderboard (`JQ-509`), and Kenya DPA 2019 DPIA/consent controls (`JQ-805`).
- **Moderation & Operations:** Implemented public contact inbox with 90-day retention & rate limiting (`JQ-710`), deployment runbooks and Render configuration (`JQ-801`, `render.yaml`, `DEPLOYMENT.md`), UAT script (`JQ-808`), and dual code/migration PR reviews.

## 2. Solomon Mutie (`@mutiesolomwi-stack`) — Frontend Lead (`apps/web` & `@jq/ui`)
- **Design System & Shared UI:** Built the shared component library (`packages/ui`), calm high-contrast theme tokens (`apps/web/src/styles/index.css`), accessible `>= 48px` touch targets, and responsive layouts (`PublicLayout`, `RoleLayout`).
- **Role Workspaces & Portals:** Implemented learner dashboard & school-ID sign-in (`JQ-109`, `JQ-702`), learner & teacher assignments UI (`JQ-703`), teacher class reports & retake controls (`JQ-409`, `JQ-704`), parent consent/erasure dashboard (`JQ-705`), and public pages (`/home`, `/about`, `/faq`, `/contact`, `/privacy`, `/terms`).
- **3D Experience, Accessibility & Low-Bandwidth UX:** Integrated the interactive 3D Quest World (`QuestWorld`, `HeroWorld`, `TapScene` with safe fallback), Web Speech read-aloud support, route-level code splitting (`React.lazy`), error reference IDs (`JQ-111`), and 360px mobile accessibility E2E checks (`JQ-802`, `JQ-803`).

## 3. Tito Kinyambu (`@TitoKilonzo`) — Backend Lead
- **Authentication & Access Control:** Implemented Argon2id password hashing, HTTP-only session management, CSRF/origin validation, mandatory temporary-password rotation, password reset flows, and role/ownership guards (`apps/api/src/middleware/auth.ts`, `auth.service.ts`, `authz.unit.test.ts`).
- **Schools, Classrooms & Parent Linking:** Built school/classroom management (`schools.service.ts`), guardian-learner relationship & consent policy enforcement (`consent-policy.ts`), assignments backend (`assignments.service.ts`), and retake grant endpoints (`JQ-409`).
- **Media Storage & Notifications:** Implemented private S3 presigned media upload/read pipeline (`apps/api/src/infrastructure/storage/s3.ts`, `media.service.ts`), in-app notifications & preferences (`notifications.service.ts`), and dual security reviews alongside the Team Lead.

## 4. Eugine Wema (`@wemaE`) — Curriculum, Assessments & QA / DevOps Lead
- **Curriculum & Content Governance:** Built validated curriculum JSON import, draft/publish/archive lifecycle (`curriculum.service.ts`), per-lesson second-person content approval (`JQ-208`, `lesson-approval.ts`), and Grade 1 CBC demo curriculum content (`prisma/seed/content/grade1-demo.json`).
- **Lesson Player & Assessment Engine:** Implemented multi-type questions (`MCQ`, matching, ordering, image, audio), server-side scoring (`scoring.ts`), duplicate-safe submission, practical evidence capture, and attempt result review (`assessment.service.ts`, `LessonPlayer.tsx`).
- **QA, CI & Testing:** Configured GitHub Actions verification workflow (`.github/workflows/ci.yml`), QA readiness reviews (`docs/QA.md`), Vitest API suites (`apps/api/tests/`), Playwright E2E specs (`e2e/`), and platform analytics scaffolding (`JQ-707`).

## 5. Wanjiku Kamande (`@WanjikuK60`) — AI & Gamification Lead
- **AI Provider Abstraction & Guardrails (Advanced Feature):** Designed the provider registry (`mock` + OpenAI-compatible slots A/B/C), fallback orchestrator (`orchestrator.ts`), rule-based input/output child-safety moderation (`safety.ts`: self-harm, violence, hate, prompt-injection, leetspeak/spaced-letter normalization, PII redaction), and advisory-locked daily rate limits (`limits.ts`).
- **AI Tutor, Teacher Assistant & Draft Governance:** Built the consent-gated Learner AI Tutor (`askTutor`), privacy-scrubbed Teacher AI Assistant (`teacher-assistant.ts`), AI lesson summarizer (`summary.ts`), draft question generator & Admin AI Management workflow (`ai-publish.service.ts`, `AiManagement.tsx`), and 30-day token/cost tracking (`pricing.ts`).
- **Gamification & Mastery Engine:** Implemented rule-driven badges (`badges.ts`), learner quests (`quests.ts`), classroom challenges (`challenges.ts`), live classroom quizzes (`live-quizzes.service.ts`), and the `3+` evidence mastery calculation (`mastery.ts`).
