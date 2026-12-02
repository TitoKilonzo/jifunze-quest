# JQ-809 design review pack

Purpose: let the team review and approve the architecture, ERD, API and ADRs in one sitting. The ticket is **not done** until everyone below has approved and the ADR status lines are changed (section 4).

Documents under review: `docs/architecture/ARCHITECTURE.md`, `docs/database/ERD.md`, `docs/api/openapi.yaml`, `docs/adr/ADR-001` to `ADR-010`, `docs/security/SECURITY.md`.

## 1. Pre-review: what was checked and fixed

The documents were compared with the code (routes, `prisma/schema.prisma`, migrations) by reading and scripted listing, not by running the application.

| Finding | Action |
|---|---|
| ERD listed 43 tables; the schema has 49. Missing: `password_reset_tokens`, `notifications`, `notification_preferences`, `content_reports`, `practical_evidence`, `media_assets`. | Added to `docs/database/erd.mmd` and `docs/database/ERD.md`. **`docs/database/erd.svg` is still the old picture**: regenerate it from `erd.mmd` (for example with `mmdc`) before approving the ERD. |
| `ARCHITECTURE.md` called `users` and `notifications` stubs, omitted `reports` and `media`, said object storage was only planned, and said audit logs covered only curriculum import and publish. | Table, diagram, hosting paragraph and known limits corrected. |
| `openapi.yaml` documents 41 operations and every implemented route is covered. Unbuilt routes (501) are left out by design. | No change, except the new admin-only `GET /admin/diagnostics/request-ip` added for JQ-801. |
| `.env.example` was referenced by the README and CI but missing. | Added. |
| All ten ADRs have status "Proposed (team to approve)". | Waiting for the team. |

## 2. Decisions to confirm, ADR by ADR

Approve, or write the objection in the last column.

| ADR | Decision to confirm | Open consequence the team accepts | Objection |
|---|---|---|---|
| 001 Modular monolith | One API, one deployment, modules per domain. | Boundaries rely on review; nothing enforces them. | |
| 002 PostgreSQL + Prisma | One schema in `prisma/`, Prisma 6, `pg` adapter, extra rules in migration SQL. | Every migration must be read so the partial index survives. | |
| 003 REST API | `/api/v1`, Zod validation, one error shape. | OpenAPI is kept current by hand. | |
| 004 AI abstraction | `AIProvider` interface, slots a, b, c, ordered fallback, mock. | Safety must be proven per vendor (JQ-610, JQ-612). | |
| 005 Server-side gamification | Server scores and awards; AI never awards XP. | XP is once-only per curriculum version only (JQ-211). | |
| 006 Curriculum versioning | Draft, then publish archives the old version; one published version platform-wide. | A new version must contain every grade you want live. | |
| 007 Auth and RBAC | Argon2id, hashed session tokens, HTTP-only cookie, CSRF, role then ownership, 404 for others' records. | Learners without email are open (JQ-109). | |
| 008 Assessment integrity | Attempt states, one-transaction grading, keys server-side, first graded try counts. | Per-question feedback allows some guessing on retakes. | |
| 009 Offline / PWA | Not in this release. | Needs a design before JQ-803 closes. | |
| 010 Child data | Collect little, no public child registration, no ids or names to AI, basic redaction. | Not a compliance claim; consent, retention, deletion and legal review are open (JQ-805, JQ-612). | |

Known design limits to accept or schedule (from `ARCHITECTURE.md`): activity identity across versions (JQ-211), published versions not enforced immutable (JQ-210), per-instance in-memory rate limits, soft AI daily limits (JQ-611), expired sessions not deleted.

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
