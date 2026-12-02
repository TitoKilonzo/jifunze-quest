# ADR-007: Authentication and RBAC

**Status:** Proposed (team to approve)

## Context
Shared school devices and children.

## Decision
Argon2id; random session token stored hashed; HTTP-only SameSite=Lax cookie (Secure in production); CSRF token; role check then ownership check. Another user's record answers 404.

## Consequences
Server-side sign-out works. Learners without email can sign in using an admin-issued `schoolIssuedId` (JQ-109); adults still require email.
