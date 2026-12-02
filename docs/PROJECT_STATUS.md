# Milestone tracker

**5 of 24 complete.** "Partial" means the Release 1 path works but the milestone is not finished.

| # | Milestone | Status |
|---|---|---|
| 1 | Approve system architecture | In progress: review pack & specs synced (`docs/reviews/JQ-809_DESIGN_REVIEW.md`), awaiting team sign-off |
| 2 | Approve database ERD | In progress: `ERD.md` and `erd.mmd` updated to 54 tables, awaiting team approval |
| 3 | Approve module contracts and API conventions | In progress: `openapi.yaml` synced, awaiting team approval |
| 4 | Create architecture decision records | **Done** (status: proposed; ready for JQ-809 sign-off) |
| 5 | Create GitHub monorepo | Partial: code ready, not pushed |
| 6 | Configure React and Express | **Done** |
| 7 | Configure PostgreSQL and Prisma | **Done** (see README checks) |
| 8 | Configure authentication and RBAC | **Done** (core + admin user directory/search JQ-107 & erasure JQ-805) |
| 9 | Set up CI/CD | Partial: CI written, not run; no CD |
| 10 | Build curriculum engine | Partial (`JQ-211` stable activity identity complete) |
| 11 | Build lesson engine | Partial |
| 12 | Build question engine | Partial |
| 13 | Build assessment engine | Partial (includes JQ-409 retake grants & practical evidence) |
| 14 | Build learner dashboard | **Done** (JQ-702, JQ-703 assignments, JQ-509 opt-in leaderboard) |
| 15 | Build XP ledger | **Done** (JQ-211 cross-version deduplication complete) |
| 16 | Build badges and quests | Partial: badges, quests, challenges, and opt-in leaderboard done |
| 17 | Build mastery tracking | Partial (`JQ-507` rules doc, UI explanation, and tests ready; awaiting teacher sign-off) |
| 18 | Integrate multiple AI providers | Partial: interface and mock only (`JQ-612` review doc ready; awaiting legal sign-off) |
| 19 | Implement AI content review | Partial: API only |
| 20 | Build teacher and parent portals | **Done** (classrooms, assignments, retakes, class reports, parent consent & erasure requests) |
| 21 | Complete automated tests | Partial (unit, authz, and route integration tests complete; DB-backed integration tests await live PostgreSQL) |
| 22 | Verify security and child protection | In progress: `JQ-805` controls & DPIA implemented; awaiting qualified Kenya DPA legal sign-off |
| 23 | Deploy staging application | In progress: `render.yaml` & `DEPLOYMENT.md` updated to npm, smoke test ready (JQ-801); external deploy pending |
| 24 | Conduct end-to-end demonstration | In progress: `docs/reviews/JQ-808_UAT_SCRIPT.md` ready; awaiting live teacher walkthrough |

## Suggested order (relative weeks from kickoff)

| Weeks | Focus | Tickets |
|---|---|---|
| 1 | Everyone runs the quick start; approve design; GitHub, CI, staging | JQ-809, JQ-110, JQ-801 |
| 2-4 | Accounts, content approval, verified content, version identity | JQ-105, 108, 109, 208, 209, 211 |
| 5-7 | More question types, quests, school management, assignments | JQ-304, 305, 505, 506, 701, 703 |
| 8 | AI safety first, then real providers | JQ-612, 610, 605 |
| 9 | Portals and reports | JQ-702, 704, 705 |
| 10 | Security, accessibility, backups, acceptance | JQ-802 to 808 |

This is a planning guide, not a delivery estimate. P1 and P2 tickets may not all fit in 10 weeks: cut scope from them first.
