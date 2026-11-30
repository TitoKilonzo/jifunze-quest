# ADR-002: PostgreSQL and Prisma

**Status:** Proposed (team to approve)

## Context
Relational data with integrity rules.

## Decision
One schema in `prisma/`. Prisma 6 with `engineType = "client"` and the `pg` driver adapter. Rules Prisma cannot express go in migration SQL.

## Consequences
Typed queries. Migrations still use the Prisma CLI engine. Check new migrations keep the partial index. Moving to Prisma 7 is a separate, tested change.
