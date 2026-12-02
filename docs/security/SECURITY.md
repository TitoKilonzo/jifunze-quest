# Security and child protection

This lists what the code does. It is **not** a security audit or a statement of legal compliance.

## In the code now

- Argon2id password hashing; hashed session tokens; HTTP-only cookies (Secure in production)
- CSRF token on signed-in writes; origin check; CORS allow-list; security headers
- The browser uses the same-origin `/api` path. Endpoint names are not secrets; provider credentials stay in server environment variables and are not exposed through `VITE_` settings.
- Role checks on protected routes, and ownership checks for learner records
- Admin-created accounts are audit-logged and must change their temporary password before accessing protected routes.
- Password reset uses random, single-use, 30-minute tokens stored only as hashes; successful resets revoke sessions. Reset requests use a generic response and are rate-limited.
- Media uploads are admin-only, private, size/MIME/signature checked, and require image alt text or an audio transcript. Learners receive short-lived media URLs only through grade-authorized lesson queries.
- Answer keys never selected for learners; scores and XP ignore client values
- Logging (JQ-111): structured JSON lines with a request ID (`X-Request-Id`); sensitive keys redacted, query strings and id-like path segments removed, and error messages from Prisma, SMTP and AI providers are not logged (they can quote the data involved). `no-console` is enforced in `apps/api/src`.
- AI: only lesson text and a redacted question are sent; drafts cannot publish themselves

Tests cover a sample of these (sign-in required, cookie flag, roles, CSRF, origin, cross-user access, answer-key leak). They do not cover all of them.

## Open before real children use it

Parental consent and onboarding, retention and deletion, wider audit logs, content reporting, AI moderation and prompt-injection testing, provider data terms, account lockout review, backups and restore test, penetration test, and review against the Kenya Data Protection Act, 2019 and its regulations.

The learner redaction only catches obvious emails, phone numbers and the learner's own name. It does **not** reliably find addresses, school names or other people's names.

## Access rules in this skeleton

| Capability                    | Learner   | Teacher        | Parent          | Admin                          |
| ----------------------------- | --------- | -------------- | --------------- | ------------------------------ |
| Take lessons                  | own grade | no             | no              | no                             |
| View progress                 | own       | own classrooms | linked children | not built yet (no admin route) |
| Import and publish curriculum | no        | no             | no              | yes                            |

This is **narrower** than the blueprint's matrix (which also lets teachers and admins complete lessons). Widen it deliberately, for example as a preview mode that records no learner data.
