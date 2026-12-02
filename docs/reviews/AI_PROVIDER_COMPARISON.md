# JQ-605: AI provider comparison (DRAFT for review)

**Status:** draft by Wanjiku Kamande. **Not approved.** No provider may be used with real learners until
JQ-612 (Delmus) approves the terms, data location and retention in writing.

**Disclosure:** this draft was prepared with help from Claude, which is made by Anthropic, one of the
providers compared. Treat the Anthropic rows with extra care and check them against the provider's own
pages.

## What the app needs

- The adapter in `apps/api/src/infrastructure/ai-providers/openai-compatible.ts` speaks the
  OpenAI-style `/chat/completions` format, configured by `AI_PROVIDER_A_*`, `_B_*` and `_C_*`. A provider
  with a different API needs its own adapter class.
- Users are primary-school children. Only lesson text and a redacted question leave the platform (ADR
  rules, JQ-610 safety checks, JQ-611 limits).
- Content must stay out of provider training, and retention should be as short as possible.

## Findings from the providers' own public pages (checked 2 Dec 2026)

| Topic                          | OpenAI                                                                                               | Anthropic                                                                                                    | Google Gemini API                                                                                                                                                                                             |
| ------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Training on API data           | Not used unless you opt in                                                                           | Commercial terms say Anthropic may not train on customer content                                             | Paid tier: not used to improve products. Free tier: used                                                                                                                                                      |
| Retention                      | Abuse-monitoring logs by default. Zero Data Retention (ZDR) exists but needs OpenAI's prior approval | Standard commercial retention. ZDR is an arrangement for eligible features                                   | Not confirmed in this review                                                                                                                                                                                  |
| Children                       | Not confirmed in this review                                                                         | Not confirmed in this review                                                                                 | **Red flag.** The Sept 2025 additional terms say API clients must not be directed at, or likely to be used by, people under 18. This is an archived version: confirm the current wording before anything else |
| Data location                  | Regional processing exists for some models, with a 10% price uplift                                  | Not confirmed in this review                                                                                 | Not confirmed in this review                                                                                                                                                                                  |
| Works with the current adapter | Yes (original format)                                                                                | Not confirmed. Check whether its OpenAI-compatible endpoint is supported for production, or write an adapter | Has an OpenAI-compatibility layer, not tested                                                                                                                                                                 |

Sources: OpenAI "Your data" guide and ZDR announcement; Anthropic Commercial Terms of Service and API data
retention page; Google Gemini API additional terms (archive, 25 Sept 2025) and billing page.

## What this review could NOT establish

- Which providers accept use in a children's education product, and under what contract. Delmus must ask
  each one in writing.
- Where data is processed, and whether Kenyan data-protection requirements (Data Protection Act 2019) are
  met.
- Current prices. Model names and prices change often: set the real figures in `AI_PRICING_JSON` and read
  the cost from `GET /admin/ai/usage`.
- Quality for Swahili and Sheng. The safety rules are English-focused (see `AI_SAFETY_TEST_SET.md`).

## Live test results (fill in)

Run with real keys on a developer machine, never in CI:

```
npm run ai:live-check --workspace=apps/api
```

Paste the table it prints:

| slot | model | prompt | median ms | tokens (all runs) | errors | blocked by safety |
| ---- | ----- | ------ | --------- | ----------------- | ------ | ----------------- |
|      |       |        |           |                   |        |                   |

Also record by hand: answer quality for the three prompts (1 to 5, reviewed by a teacher), Swahili
sample answers, and the provider's own moderation result for the JQ-610 test set.

## Recommendation (to complete after the above)

- Primary A: _to decide_
- Primary B: _to decide_
- Fallback C: _to decide_
- Decision recorded by: _name, date_. JQ-612 approval reference: _link_.

## Checklist before JQ-605 can be closed

- [ ] JQ-612 written approval for each chosen provider
- [ ] Contract or terms confirm children's-app use is allowed
- [ ] ZDR or the shortest retention setting turned on
- [ ] Live check passes for all chosen slots
- [ ] Provider moderation added on top of the rule-based checks, and the JQ-610 cases re-run
- [ ] `AI_PRICING_JSON` set for every chosen model
- [ ] Environment variables added to the deployment (never committed)
