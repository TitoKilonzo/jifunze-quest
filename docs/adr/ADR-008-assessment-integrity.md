# ADR-008: Assessment integrity

**Status:** Proposed (team to approve)

## Context
Results must be trustworthy.

## Decision
CREATED > IN_PROGRESS > SUBMITTED > GRADED. Automatic grading completes in one transaction, so SUBMITTED is not stored for long today; it is for teacher review. Answer keys stay server-side; option keys are randomised at import. Mastery uses the first graded try per activity.

## Consequences
Feedback says right or wrong per question, so retakes allow some guessing; the retake limit and first-try evidence reduce the effect.
