# Architecture

A modular monolith: one React app and one Express API over one PostgreSQL database.

```mermaid
flowchart TB
  U[Learner / Teacher / Parent / Admin] --> W[React web app]
  W -->|same-origin /api/v1| S[Security: origin, session, CSRF, roles, rate limits]
  S --> M[Domain modules]
  M --> DB[(PostgreSQL via Prisma)]
  M --> G[AI orchestrator]
  G --> P[Provider adapters: A, B, C or mock]
  M --> O[(S3-compatible object storage, optional)]
```

## Modules

| Module | Owns | Calls | State |
|---|---|---|---|
| auth | accounts, sessions | database | working |
| users | user administration, schools, classrooms, enrolments, PII erasure, retention purge | auth | working (create, search/list, erase, retention purge) |
| schools | classrooms, guardians, "who can see this learner", consent | progress (report routes) | working |
| curriculum | versions, outcomes, import, publish (`stableKey` continuity) | database | working (core) |
| learning | learner lesson view | schools | working (core) |
| assessments | attempts, scoring, retake grants | learning, progress, gamification | working (core) |
| gamification | XP, badges, quests, challenges, opt-in leaderboard | database | working (core) |
| progress | lesson progress, mastery, reports | gamification | working (core) |
| ai | tutor, drafts, review, routing | learning, ai-providers | mock only |
| notifications | in-app notifications and preferences | database | working |
| reports | content reports, moderation, public contact inbox | database | working |
| media | private image and audio uploads | object storage | working when `S3_*` is configured |
| analytics | de-identified metrics | | stub (JQ-707) |

`learning/learner.routes.ts` is the learner-facing route file; it calls several services.

**Boundary rule:** change another module's data only through its service. Some read paths still join across tables for efficiency (for example the curriculum filter in learning, the lesson-completion count in progress, and role lookups). The rule is a review convention; nothing enforces it automatically.

## The submit transaction

`submitAttempt` takes a per-learner database lock, then in **one transaction**: checks ownership and state, scores, stores responses and the result, records mastery evidence and lesson progress, and awards XP and badges. A repeat returns the stored result and awards nothing.

## Hosting

The web app calls `/api` on its own origin, which keeps the session cookie first-party. In development Vite proxies it. On Render alone (`render.yaml`) one service serves the API and the built web app. With Vercel in front, `apps/web/vercel.json` rewrites `/api` to Render. Set `WEB_ORIGIN` to the web address and `TRUST_PROXY` to the number of proxy hops. See `docs/deployment/DEPLOYMENT.md`.

## Known design limits

- Published versions are immutable only because no edit endpoint exists. The database does not enforce it (JQ-210).
- Rate limits are held in memory, so they are per API instance.
- AI daily limits are soft under parallel requests (JQ-611).
- Retention purge (`POST /admin/retention/purge`) deletes expired sessions, reset tokens, and 90-day contact messages on admin trigger or scheduled job (not an automatic background cron inside the API process).
- Audit logs cover curriculum import and publish, user creation/erasure, retention purges, guardian consent/erasure requests, school/classroom/enrolment changes, practical evidence, contact status updates, and content moderation. They do not yet cover sign-in events or media uploads.
