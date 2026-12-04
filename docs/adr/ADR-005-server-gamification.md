# ADR-005: Server-authoritative gamification

**Status:** Proposed (team to approve)

## Context
Clients can be altered.

## Decision
Only the server scores and awards. XP is a ledger with a unique source per learner. AI never awards XP or decides mastery.

Teacher-led live quizzes are practice-only: answers and scores are verified on the server, but they do not create assessment attempts, award XP, or change mastery.

## Consequences
Once-only within a curriculum version. Cross-version identity is open (JQ-211).
