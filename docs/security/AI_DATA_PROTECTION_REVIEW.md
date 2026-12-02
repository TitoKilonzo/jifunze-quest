# JQ-612: AI Data-Protection & Vendor Review

**Ticket:** JQ-612 — AI data-protection review  
**Status:** Ready for qualified legal / DPO sign-off (Release 1 ships with `mock` AI provider only)  
**Owner:** Lead (`M1`)  
**Related ADRs:** `docs/adr/ADR-004-ai-abstraction.md`, `docs/adr/ADR-010-child-data.md`  
**Related Safety Controls:** `docs/security/AI_SAFETY_TEST_SET.md`, `apps/api/src/modules/ai/safety.ts`

---

## 1. Current Release 1 Posture

In Release 1, `AI_ROUTE_TUTOR` and `AI_ROUTE_GENERATION` default to `"mock"`. **No child text, user identifiers, or curriculum prompts leave the Jifunze Quest API server to an external LLM vendor** unless an operator explicitly configures `AI_OPENAI_COMPATIBLE_*` or future provider credentials in server environment variables.

When the tutor endpoint (`POST /api/v1/learner/lessons/:id/tutor`) runs:

1. Learner `displayName`, email addresses, and phone numbers are stripped by `redactLearnerText()` before prompt construction.
2. Only the lesson title, lesson body, and redacted learner question are sent to the configured `AIProvider`.
3. `AiInteraction` logs `learnerId`, `modelId`, `requestType`, and `promptVersion` internally without storing raw child questions or personal details, and is purged upon user erasure (`JQ-805`).
4. Draft generated questions/summaries (`AiGeneration`) are placed in `DRAFT` status and require explicit human administrator review (`AiReview`) before any use (`JQ-609`).

---

## 2. Mandatory Requirements Before Enabling Any External Provider

Before setting `AI_ROUTE_TUTOR` or `AI_ROUTE_GENERATION` to a real external provider in production or staging:

| Requirement | Standard Required for Approval | Verification Method |
|---|---|---|
| **Data Processing Agreement (DPA)** | Signed DPA naming Jifunze Quest / school controller and vendor processor | Legal review of signed vendor DPA |
| **No Model Training on Child Data** | Contractual zero-training / zero-human-review guarantee via API terms | Written confirmation in vendor API enterprise/privacy terms |
| **Prompt/Response Retention** | Zero-day retention preferred; maximum 30-day abuse-monitoring retention documented and approved | Vendor enterprise retention setting verified in dashboard |
| **Data Residency & Cross-Border Transfer** | Hosting region documented; safeguards under Kenya Data Protection Act, 2019 Part VI (Section 48–49) executed | DPO / legal transfer impact assessment |
| **PII Minimisation & Redaction** | No user IDs, learner names, school names, emails, or IP addresses forwarded in API payloads; strip headers/metadata | Code audit of `apps/api/src/infrastructure/ai-providers/*` + `safety.ts` |
| **Age-Appropriate Safety Gate** | All candidate models pass `docs/security/AI_SAFETY_TEST_SET.md` (JQ-610) | Executed automated safety suite log |

---

## 3. Vendor Assessment Checklist (Template Per External Slot)

Complete one table per configured provider (`Slot A`, `Slot B`, `Fallback`):

| Field | Slot A (Primary Tutor) | Slot B (Primary Generation) | Slot C (Fallback) |
|---|---|---|---|
| Provider & Entity Name | `MockProvider` (Local) | `MockProvider` (Local) | `MockProvider` (Local) |
| Processing Region | Local process only | Local process only | Local process only |
| Retention Period | 0 days (in-memory mock) | 0 days (in-memory mock) | 0 days (in-memory mock) |
| Used for Model Training? | No | No | No |
| Sub-processors Disclosed? | N/A | N/A | N/A |
| DPA Executed & Filed? | N/A (Mock) | N/A (Mock) | N/A (Mock) |

---

## 4. Sign-Off Record

| Reviewer | Role | Decision (Approve / Hold) | Date | Notes |
|---|---|---|---|---|
| Ogora Delmus | M1 Lead | Technical safeguards verified | | Requires legal/DPO confirmation before external LLM keys are enabled |
| _Qualified Legal / DPO_ | External / School DPO | Pending sign-off | | Review vendor DPA & Kenya DPA Sec. 48 before production external AI |
