# Mastery rules and thresholds (JQ-507)

**Status:** Documented and tested in `apps/api/src/modules/progress/mastery.ts`; awaiting live teacher workshop sign-off.

## 1. Core rules

1. **Minimum evidence rule (`MIN_EVIDENCE = 3`):**
   - Fewer than 3 pieces of evidence for a learning outcome yields `NOT_ENOUGH_EVIDENCE`.
   - One quiz alone is never enough to claim mastery.
2. **Evidence sources:**
   - **Activity evidence (`ACTIVITY`):** Only the learner's **first graded attempt** per activity counts toward mastery, so retrying after reading feedback does not inflate mastery scores.
   - **Cross-version deduplication (`JQ-211`):** Each activity carries a `stableKey` across curriculum versions so re-publishing unchanged content does not add duplicate evidence for the same work.
   - **Practical evidence (`PRACTICAL`):** Assigned teachers can record practical classroom observations (`0–100` score) against an outcome, and each observation counts as an additional piece of evidence.
3. **Average score bands:**
   - Average `< 60%` → **Developing** (`DEVELOPING`)
   - Average `60% – 79%` → **Proficient** (`PROFICIENT`)
   - Average `>= 80%` → **Mastered** (`MASTERED`)

## 2. Worked examples

| Scores for one outcome | Evidence count | Mean score | Calculated level |
|---|---|---|---|
| `[100, 95]` | 2 | — | `NOT_ENOUGH_EVIDENCE` |
| `[50, 60, 65]` | 3 | 58.3% | `DEVELOPING` |
| `[60, 60, 60]` | 3 | 60.0% | `PROFICIENT` |
| `[70, 80, 85]` | 3 | 78.3% | `PROFICIENT` |
| `[80, 80, 80]` | 3 | 80.0% | `MASTERED` |
| `[75, 85, 80]` | 3 | 80.0% | `MASTERED` |

## 3. Teacher review & sign-off

| Teacher / Reviewer | School / Role | Approved thresholds? | Notes | Date |
|---|---|---|---|---|
| _Pending live teacher session_ | Teacher panel | Pending | Rules implemented in `mastery.ts` and displayed in `ReportView.tsx` | — |
