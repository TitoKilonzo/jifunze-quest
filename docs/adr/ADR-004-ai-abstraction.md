# ADR-004: Multi-provider AI abstraction

**Status:** Proposed (team to approve)

## Context
No vendor lock-in; no vendor chosen yet.

## Decision
`AIProvider` interface, env-configured slots a, b, c, ordered fallback, offline mock. `generateStructured` also returns usage metadata, a small change to the blueprint's signature.

## Consequences
Vendors can change by configuration if they speak the supported API; others need an adapter. Safety must be proven separately.
