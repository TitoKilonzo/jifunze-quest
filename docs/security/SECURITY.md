# Security and child protection

This lists what the code does. It is **not** a security audit or a statement of legal compliance.

## In the code now

- Argon2id password hashing; hashed session tokens; HTTP-only cookies (Secure in production)
- CSRF token on signed-in writes; origin check; CORS allow-list; security headers
- The browser uses the same-origin `/api` path. Endpoint names are not secrets; provider credentials stay in server environment variables and are not exposed through `VITE_` settings.
- Role checks on protected routes, and ownership checks for learner records
- Admin-created accounts are audit-logged and must change their temporary password before accessing protected routes.
- Paginated admin user search excludes `passwordHash`; PII erasure (`POST /admin/users/:userId/erase`) wipes credentials, sessions, reset tokens, and identifiers while keeping anonymous audit references (`JQ-107`, `JQ-805`).
- Guardian consent status and parent-triggered erasure requests (`POST /parent/children/:learnerId/consent`, `erasure-request`) and admin retention purge (`POST /admin/retention/purge`) (`JQ-805`).
- Public contact messages (`POST /public/contact`) are rate-limited, honeypot-protected, and automatically expire after 90 days (`JQ-710`).
- Optional opt-in learner leaderboard (`JQ-509`) exposes chosen nicknames, rank, XP, and level only—never real names, IDs, or assessment scores.
- Password reset uses random, single-use, 30-minute tokens stored only as hashes; successful resets revoke sessions. Reset requests use a generic response and are rate-limited.
- Media uploads are admin-only, private, size/MIME/signature checked, and require image alt text or an audio transcript. Learners receive short-lived media URLs only through grade-authorized lesson queries.
- Answer keys never selected for learners; scores and XP ignore client values
- Logging (JQ-111): structured JSON lines with a request ID (`X-Request-Id`); sensitive keys redacted, query strings and id-like path segments removed, and error messages from Prisma, SMTP and AI providers are not logged (they can quote the data involved). `no-console` is enforced in `apps/api/src`.
- AI: only lesson text and a redacted question are sent; drafts cannot publish themselves

Tests cover a sample of these (sign-in required, cookie flag, roles, CSRF, origin, cross-user access, answer-key leak). They do not cover all of them.

## Open before real children use it

Qualified legal / DPO sign-off on `docs/security/CHILD_DATA_PROTECTION_DPIA.md` (Kenya Data Protection Act, 2019) and `docs/security/AI_DATA_PROTECTION_REVIEW.md` before enabling external AI providers, school onboarding policy verification for parental consent, AI moderation/prompt-injection live testing against real vendors, account lockout review, database backups and restore drill (`JQ-807`), penetration test, and live UAT with partner teachers (`JQ-808`).

The learner redaction only catches obvious emails, phone numbers and the learner's own name. It does **not** reliably find addresses, school names or other people's names.

## Access rules in this skeleton

| Capability                    | Learner   | Teacher        | Parent          | Admin                          |
| ----------------------------- | --------- | -------------- | --------------- | ------------------------------ |
| Take lessons                  | own grade | no             | no              | no                             |
| View progress                 | own       | own classrooms | linked children | not built yet (no admin route) |
| Import and publish curriculum | no        | no             | no              | yes                            |

This is **narrower** than the blueprint's matrix (which also lets teachers and admins complete lessons). Widen it deliberately, for example as a preview mode that records no learner data.
