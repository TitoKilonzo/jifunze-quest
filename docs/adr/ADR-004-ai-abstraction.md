# ADR-004: Multi-provider AI abstraction

**Status:** Proposed (team to approve)

## Context
No vendor lock-in. Groq is the first provider candidate to validate, but has not been approved for child-facing use.

## Decision
`AIProvider` interface, env-configured slots a, b, c, ordered fallback, offline mock. The existing OpenAI-compatible adapter can connect to Groq at `https://api.groq.com/openai/v1`; configure `AI_PROVIDER_A_NAME=groq`, a production model ID currently listed by Groq (for example `openai/gpt-oss-120b`), and a Groq API key in the selected slot. Groq documents its [OpenAI-compatible endpoint](https://console.groq.com/docs/openai) and [supported models](https://console.groq.com/docs/models). `generateStructured` also returns usage metadata, a small change to the blueprint's signature.

The application currently routes both tutor and generation requests to `mock`. Keep those routes mocked until the safety and data-protection reviews (JQ-610 and JQ-612) are approved; after approval, route a request to slot `a` with `AI_ROUTE_TUTOR=a` and/or `AI_ROUTE_GENERATION=a`. Provider credentials must remain local/server-side and must never be exposed to the browser or committed.

## Consequences
Vendors can change by configuration if they speak the supported API; others need an adapter. Groq compatibility is a configuration candidate, not a live-tested or approved production integration. Safety must be proven separately.
