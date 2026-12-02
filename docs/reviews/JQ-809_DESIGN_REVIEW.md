# JQ-809 design review pack

Purpose: let the team review and approve the architecture, ERD, API and ADRs in one sitting. The ticket is **not done** until everyone below has approved and the ADR status lines are changed (section 4).

Documents under review: `docs/architecture/ARCHITECTURE.md`, `docs/database/ERD.md`, `docs/api/openapi.yaml`, `docs/adr/ADR-001` to `ADR-010`, `docs/security/SECURITY.md`.

## 1. Pre-review: what was checked and fixed

The documents were compared with the code (routes, `prisma/schema.prisma`, migrations) by reading and scripted listing, not by running the application.

| Finding | Action |
|---|---|
| ERD updated from 43 → 49 → 54 tables. Latest additions: `challenges`, `challenge_completions`, `assignments`, `retake_grants`, `contact_messages`, `activities.stable_key`, `users.leaderboard_*`/`erased_at`, `guardian_relationships.consent_*`. | Added to `docs/database/erd.mmd` and `docs/database/ERD.md`. |
| `ARCHITECTURE.md` called `users` and `notifications` stubs, omitted `reports` and `media`, and listed `JQ-211` and expired-session deletion as open limits. | Module table, hosting paragraph, and known limits updated (`JQ-211` and retention purge implemented). |
| `openapi.yaml` updated with every implemented route including `/public/contact`, `/admin/users` (GET/erase), `/admin/retention/purge`, `/admin/contact-messages`, `/learner/leaderboard`, `/learner/assignments`, `/teacher/assignments`, `/teacher/learners/{learnerId}/retakes`, and `/parent/children/{learnerId}/consent` & `erasure-request`. Unbuilt routes (`JQ-707`, etc.) remain out by design. | Synced with Express routes and Zod schemas. |
| Governance packs prepared for `JQ-507` (`docs/curriculum/MASTERY_RULES.md`), `JQ-612` (`docs/security/AI_DATA_PROTECTION_REVIEW.md`), `JQ-805` (`docs/security/CHILD_DATA_PROTECTION_DPIA.md`), and `JQ-808` (`docs/reviews/JQ-808_UAT_SCRIPT.md`). | Ready for stakeholder / legal / teacher sign-off. |
| All ten ADRs have status "Proposed (team to approve)". | Waiting for team sign-off. |

## 2. Decisions to confirm, ADR by ADR

Approve, or write the objection in the last column.

| ADR | Decision to confirm | Open consequence the team accepts | Objection |
|---|---|---|---|
| 001 Modular monolith | One API, one deployment, modules per domain. | Boundaries rely on review; nothing enforces them. | |
| 002 PostgreSQL + Prisma | One schema in `prisma/`, Prisma 6, `pg` adapter, extra rules in migration SQL. | Every migration must be read so the partial index survives. | |
| 003 REST API | `/api/v1`, Zod validation, one error shape. | OpenAPI is kept current by hand. | |
| 004 AI abstraction | `AIProvider` interface, slots a, b, c, ordered fallback, mock. | Safety must be proven per vendor (`JQ-610`, `JQ-612` checklist ready). | |
| 005 Server-side gamification | Server scores and awards; AI never awards XP. | Cross-version deduplication uses `Activity.stableKey` (`JQ-211`). | |
| 006 Curriculum versioning | Draft, then publish archives the old version; one published version platform-wide. | A new version must contain every grade you want live. | |
| 007 Auth and RBAC | Argon2id, hashed session tokens, HTTP-only cookie, CSRF, role then ownership, 404 for others' records. | Learner sign-in via school-issued ID (`JQ-109`) implemented. | |
| 008 Assessment integrity | Attempt states, one-transaction grading, keys server-side, first graded try counts. | Per-question feedback allows some guessing on retakes; extra tries audited (`JQ-409`). | |
| 009 Offline / PWA | Not in this release. | Needs a design before JQ-803 closes (PWA follow-up plan documented). | |
| 010 Child data | Collect little, no public child registration, no ids or names to AI, basic redaction, consent & erasure flows. | Technical controls & DPIA implemented (`JQ-805`); requires qualified Kenya DPA legal sign-off. | |

Known design limits to accept or schedule (from `ARCHITECTURE.md`): published versions not enforced immutable in SQL (JQ-210), per-instance in-memory rate limits, soft AI daily limits (JQ-611), retention purge triggered on admin request or cron rather than inside the API loop.

## 3. Sign-off

| Name | Slot | Approve / objections | Date |
|---|---|---|---|
| Ogora Delmus | M1 Lead | | |
| Mutie Solomon | M2 Frontend | | |
| Tito Kinyambu | M3 Backend | | |
| Eugine (wemaE) | M4 Curriculum, QA & DevOps | | |
| Wanjiku Kamande | M5 AI & Gamification | | |

## 4. After approval

Change the status of each approved ADR (use the real date, and list only the approved files):

```bash
sed -i 's/^\*\*Status:\*\* Proposed (team to approve)/**Status:** Accepted (YYYY-MM-DD)/' docs/adr/ADR-001-modular-monolith.md   # repeat per file
```

Then set JQ-809 to Done in `docs/backlog.csv`, update `docs/PROJECT_STATUS.md` (items 1 and 4), and record objections that were not resolved as new tickets. The project board part of this ticket is in `docs/PROJECT_BOARD.md`.
