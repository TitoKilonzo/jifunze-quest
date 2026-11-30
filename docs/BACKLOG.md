# Implementation backlog

Ticket IDs match the `501` API responses and the "Not built yet" screens in the app.
Size is a rough guess: S about 2, M about 4, L about 8 points. Re-estimate as a team.

P0 = required for a functioning, safe core release. P1 = full initial experience. P2 = later.

## Epic 1: Project foundation

**Already in the skeleton:** Monorepo, React + Express, PostgreSQL + Prisma, migration, sign-in, RBAC, CSRF, CI workflow, shared validation/types.

| ID | Work | Owner | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|---|
| JQ-105 | Adult registration with parental-consent flow | Backend | P0 | L | JQ-805 | No child can self-register; consent is recorded before a learner account is active. |
| JQ-106 | Password reset | Backend | P1 | M | - | Token is single-use, expires, is stored hashed; response does not reveal whether an email exists. |
| JQ-107 | List and search users | Backend | P1 | S | - | Admin only; paginated; never returns password hashes. |
| JQ-108 | Create accounts and assign roles | Backend | P0 | M | - | Admin only; audit-logged; temporary password must be changed. |
| JQ-109 | Learner sign-in without an email address | Backend | P0 | M | ADR-007 | A young learner can sign in safely using a school-issued ID. |
| JQ-110 | Production bootstrap: roles, levels, badges and first admin | Lead | P0 | S | - | A fresh production database gets reference data and one admin without the demo seed. |
| JQ-111 | Structured logging, request IDs and error monitoring | QA & DevOps | P0 | M | - | Errors are visible in one place; logs contain no passwords or children's text. |
| JQ-112 | Shared UI package and component conventions | Frontend | P2 | M | - | Buttons, fields and cards come from packages/ui. |

## Epic 2: Curriculum engine

**Already in the skeleton:** Versioned import and publish, Grades 1-9 structure, grade-limited browsing.

| ID | Work | Owner | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|---|
| JQ-206 | Competencies and values management | Curriculum | P1 | M | - | Admin maps them to outcomes in a draft version only. |
| JQ-208 | Per-lesson content review and approval | Curriculum | P0 | L | - | A lesson cannot publish without a recorded approval. |
| JQ-209 | Verified Grade 1 Environmental Activities content | Curriculum | P0 | L | Official KICD design | Each outcome is checked against the official design by a second person and the source is recorded. |
| JQ-210 | Draft preview and database-level immutability | Curriculum | P1 | M | JQ-208 | Admins can preview a draft; published rows cannot be changed even by a bug. |
| JQ-211 | Stable activity identity across curriculum versions | Lead | P0 | M | - | Publishing a new version cannot pay XP or add mastery evidence again for unchanged work. |

## Epic 3: Learning engine

**Already in the skeleton:** Lesson player; matching, multiple-choice and true/false; completion and saved progress.

| ID | Work | Owner | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|---|
| JQ-304 | Ordering, image-based and audio questions | Curriculum | P1 | L | JQ-305 | Each type has schema, server scoring, accessible renderer and tests. |
| JQ-305 | Object storage adapter for media | Backend | P1 | M | - | Uploads are type and size checked; media needs alt text or a transcript. |
| JQ-309 | Explicit lesson and activity ordering | Curriculum | P1 | S | - | Order is set in the import file and kept in the database. |
| JQ-310 | Practice mode (no XP, no mastery) | Curriculum | P2 | M | - | Practice never changes XP or mastery. |

## Epic 4: Assessment engine

**Already in the skeleton:** Attempts, server scoring, stored responses and results, feedback, retake limit, duplicate-submit protection.

| ID | Work | Owner | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|---|
| JQ-408 | Teacher-reviewed practical evidence | Curriculum | P1 | L | - | Only the assigned teacher can add it; it is audited and counts toward mastery. |
| JQ-409 | Configurable retake policy and teacher reset | Backend | P1 | M | - | A teacher can grant more tries to an assigned learner; history is kept. |

## Epic 5: Gamification

**Already in the skeleton:** Once-only XP ledger, levels, two badges, evidence-based mastery.

| ID | Work | Owner | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|---|
| JQ-505 | Quests and quest progress | AI & Gamification | P1 | L | - | Progress is calculated on the server only. |
| JQ-506 | Achievements screen and rule-driven badges | AI & Gamification | P1 | M | - | Badge rules come from badges.criteria, not hard-coded codes. |
| JQ-507 | Agree mastery rules with teachers | AI & Gamification | P1 | S | - | Thresholds are documented, approved and tested. |
| JQ-508 | Classroom challenges | AI & Gamification | P2 | M | JQ-505 | A teacher can run a challenge for their own class. |
| JQ-509 | Optional leaderboard | AI & Gamification | P2 | M | JQ-805 | Opt-in; no full names or performance detail. |

## Epic 6: Multi-AI

**Already in the skeleton:** Provider interface, 3 configurable slots, fallback, mock tutor, draft generation, review decision, basic redaction and limits.

| ID | Work | Owner | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|---|
| JQ-605 | Choose and test two primary AI providers and a fallback | AI & Gamification | P1 | L | JQ-610, JQ-612 | Quality, privacy terms, latency and cost are compared in writing; adapters pass a live test. |
| JQ-607 | Lesson summaries | AI & Gamification | P1 | M | JQ-605 | Saved as draft; needs review. |
| JQ-608 | Teacher assistant | AI & Gamification | P2 | M | JQ-605 | No identifiable learner data is sent. |
| JQ-609 | AI management and review screen; publish approved drafts | AI & Gamification | P1 | L | JQ-208 | Only approved drafts enter a new draft curriculum version. |
| JQ-610 | Moderation, age-appropriateness and prompt-injection testing | AI & Gamification | P0 | L | - | A documented test set passes. Required before any real AI is used with children. |
| JQ-611 | Hard usage limits, cost estimates and stored prompt versions | AI & Gamification | P1 | M | - | Parallel requests cannot exceed limits; cost is visible per model. |
| JQ-612 | AI data-protection review | Lead | P0 | M | - | Provider terms, data location and retention are approved in writing. |

## Epic 7: User portals

**Already in the skeleton:** Basic learner, teacher, parent and admin screens; linked public Home, About and Contact pages with dropdown menus.

| ID | Work | Owner | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|---|
| JQ-701 | Schools, classrooms and enrolment | Backend | P1 | L | JQ-108 | Admin manages them in the UI; every change is audited. |
| JQ-702 | Learner dashboard and subject pages | Frontend | P1 | M | - | Works at 360px width and by keyboard. |
| JQ-703 | Assignments | Backend | P1 | L | JQ-701 | Teacher assigns only to own classes; learners see due work. |
| JQ-704 | Class reports | Frontend | P1 | M | - | Teacher sees only own classes. |
| JQ-705 | Teacher, parent and admin dashboard polish | Frontend | P1 | M | - | Loading, empty and error states are covered. |
| JQ-707 | Aggregated platform analytics | QA & DevOps | P2 | M | - | No individual child can be identified. |
| JQ-708 | Notifications and preferences | Backend | P2 | M | - | Users control what they receive. |
| JQ-710 | Send Contact messages from the site | Backend | P2 | M | JQ-805 | Messages are rate-limited, spam-protected and stored or delivered under an agreed retention rule. |

## Epic 8: Production readiness

**Already in the skeleton:** Unit, integration and one end-to-end test.

| ID | Work | Owner | Pri | Size | Depends on | Done when |
|---|---|---|---|---|---|---|
| JQ-801 | Deploy staging (Vercel + Render + PostgreSQL) | QA & DevOps | P0 | M | JQ-110 | Staging runs the Release 1 journey; req.ip is correct behind the proxy. |
| JQ-802 | Wider test coverage and cross-module integration | QA & DevOps | P0 | L | - | Each new endpoint has authorisation tests. |
| JQ-803 | Accessibility and low-bandwidth testing | Frontend | P0 | M | - | Keyboard and screen-reader pass; tested on a slow connection and PWA plan recorded (ADR-009). |
| JQ-804 | Security and performance testing | QA & DevOps | P0 | L | - | No unapproved critical findings. |
| JQ-805 | Child data protection: consent, retention, deletion | Lead | P0 | L | - | Reviewed against the Kenya Data Protection Act, 2019 by someone qualified. |
| JQ-806 | Content reporting and moderation | Backend | P1 | M | - | Users can report content; admins can act. |
| JQ-807 | Database backup and restore drill | QA & DevOps | P0 | S | JQ-801 | A restore is performed and timed. |
| JQ-808 | User acceptance testing and demonstration | Lead | P0 | M | JQ-802 | Teachers walk through the journey and issues are logged. |
| JQ-809 | Review and approve architecture, ERD, API and ADRs; set up the project board | Lead | P0 | S | - | Team agrees; ADR status changes to Accepted. |
