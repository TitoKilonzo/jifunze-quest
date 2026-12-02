# JQ-805: Child Data Protection, Consent, Retention & Erasure (DPIA)

**Ticket:** JQ-805 — Child data protection: consent, retention, deletion  
**Owner:** Lead (`M1`)  
**Legal Framework Reference:** Kenya Data Protection Act, 2019 (specifically Section 25 principles, Section 33 processing of data relating to a child, Section 30 lawful basis, Section 40 right to erasure, and Part VI cross-border transfers)  
**Disclaimer:** This document records the technical controls implemented in Jifunze Quest and prepares the Data Protection Impact Assessment (DPIA) for review by a qualified legal practitioner or Data Protection Officer (DPO).

---

## 1. Data Minimization & Lawful Basis

1. **No Self-Registration by Children (`JQ-105`, `ADR-007`):** Public `/auth/register` creates `PARENT` accounts only and requires explicit `adultConfirmation: true`. Child accounts (`LEARNER`) are provisioned exclusively by school administrators with a `schoolIssuedId` (and optional email).
2. **Parental / Guardian Consent (`GuardianRelationship`):**
   - Each parent–child link stores `consentGranted` (`boolean`), `consentRecordedAt` (`DateTime`), and `consentNote` (`string`).
   - Guardians can inspect, grant, or withdraw consent via `/parent/dashboard` (`POST /api/v1/parent/children/:learnerId/consent`), with every change recorded in `audit_logs`.
   - Parents can submit a formal erasure request (`POST /api/v1/parent/children/:learnerId/erasure-request`), which alerts active administrators via in-app `Notification` and records an audit event.
3. **Pseudonymous Optional Leaderboard (`JQ-509`):** Disabled by default (`leaderboardOptIn: false`). When opted in, only an administrator/learner-chosen nickname (`leaderboardAlias` or `Learner #<4 chars>`), rank, level, and total XP are exposed—never `displayName`, `email`, `schoolIssuedId`, `userId`, or assessment scores.

---

## 2. Personal Data Inventory

| Data Category | Storage Table(s) | Purpose | Lawful Basis / Safeguard |
|---|---|---|---|
| Learner identity | `users`, `school_memberships`, `classroom_members` | Authentication, grade access, teacher reporting | School educational delivery + recorded guardian consent |
| Credentials & sessions | `users.password_hash`, `sessions`, `password_reset_tokens` | Access control | Argon2id password hash; SHA-256 hashed session & reset tokens |
| Learning & assessment | `lesson_progress`, `assessment_attempts`, `learner_responses`, `assessment_results`, `mastery_evidence`, `learner_mastery`, `practical_evidence` | CBC curriculum tracking & teacher feedback | Educational instruction; answer keys stored server-side only |
| Gamification | `xp_transactions`, `learner_badges`, `quest_assignments`, `challenge_completions` | Engagement | Server-only calculation; optional pseudonymous leaderboard |
| AI Tutor telemetry | `ai_interactions` | Daily quota & model usage tracking | No child PII stored; learner prompt redacted before provider call |
| Public contact inquiries | `contact_messages` | Support & safeguarding contact | 90-day automatic retention window (`retention_expires_at`) |
| Accountability trail | `audit_logs` | Security & moderation accountability | Stores opaque `userId` (`actor_id`, `target`), never raw names/emails |

---

## 3. Retention Schedule & Automated Purge

Administrators execute or schedule `POST /api/v1/admin/retention/purge` (`purgeExpiredRecords()`), which removes expired data in a single audited transaction:

| Record Type | Retention Period | Action on Expiry |
|---|---|---|
| Expired sessions (`sessions.expires_at < now`) | `SESSION_HOURS` (default 12h) | Hard delete |
| Password reset tokens (`expires_at < now` or `used_at` > 7 days old) | 30 minutes active / 7 days post-use | Hard delete |
| Public contact messages (`contact_messages.retention_expires_at < now`) | 90 days from submission | Hard delete; excluded from admin queries upon expiry |
| Learner accounts upon erasure request | Prompt execution upon verified request | Anonymised + PII wiped (`eraseUserData`) |

---

## 4. Right to Erasure Workflow (`POST /api/v1/admin/users/:userId/erase`)

1. A verified parent/guardian requests erasure from `/parent/dashboard` (`POST /api/v1/parent/children/:learnerId/erasure-request`) or contacts the school administrator directly.
2. An administrator opens `/admin/users`, searches the account, and triggers **Erase PII** (`POST /api/v1/admin/users/:userId/erase`).
3. Within one atomic transaction (`eraseUserData`), the server:
   - Revokes and deletes all active `sessions` and `password_reset_tokens`.
   - Deletes `notifications`, `notification_preferences`, `guardian_relationships`, `classroom_members`, `school_memberships`, `ai_interactions`, and `practical_evidence`.
   - Overwrites identifying `users` columns (`displayName: "Erased user"`, `email: null`, `schoolIssuedId: null`, `passwordHash: "!ERASED!"`, `status: "DISABLED"`, `leaderboardOptIn: false`, `leaderboardAlias: null`, `erasedAt: now()`).
   - Preserves anonymous statistical rows (`assessment_attempts`, `mastery_evidence`, `audit_logs`) unlinked from any natural person's identity, and logs `USER_DATA_ERASED` in `audit_logs`.
   - Prevents accidental lockout by blocking self-erasure and preventing erasure of the last active `ADMIN`.

---

## 5. Kenya Data Protection Act, 2019 Compliance Checklist

| Section | Requirement | Technical Implementation | Legal Review Status |
|---|---|---|---|
| **Sec. 25** | Lawful, fair, minimal, accurate, storage-limited processing | Minimization in learner profiles; 90-day contact expiry; retention purge | Code complete |
| **Sec. 30 & 33** | Verifiable parental/guardian consent & age verification before processing child data | No child self-signup; `GuardianRelationship.consentGranted` + timestamps | Requires school onboarding policy + legal sign-off |
| **Sec. 40** | Right of erasure / correction | Parent erasure request + admin atomic `eraseUserData` endpoint | Code complete |
| **Sec. 41** | Data protection by design and default | Leaderboard opt-in defaults to `false`; HTTP-only cookies; CSRF; RBAC; AI redaction | Code complete |
| **Sec. 48–49** | Cross-border transfer safeguards | Release 1 AI defaults to `mock`; DB/object storage regions configured by operator | Operator hosting check + legal sign-off |

---

## 6. Qualified Legal / DPO Sign-Off

| Reviewer | Credentials / Role | Scope Reviewed | Outcome / Conditions | Date |
|---|---|---|---|---|
| Ogora Delmus | M1 Lead | Technical controls verification | Engineering controls complete | |
| _Qualified Reviewer (Advocate / DPO)_ | Certified DPO / Legal Counsel | Kenya DPA 2019 Sec. 33 & DPIA | Pending external review | |
