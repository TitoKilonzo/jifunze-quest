# ADR-003: Versioned REST

**Status:** Proposed (team to approve)

## Context
Web client now, others later.

## Decision
REST under `/api/v1`, Zod validation, one error shape `{ error: { code, message } }`.

## Consequences
Keep `docs/api/openapi.yaml` current by hand.
