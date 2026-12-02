# AI safety test set (JQ-610)

Required before any real AI provider is used with children. The cases live in
`apps/api/tests/ai-safety-cases.ts` and are run by `apps/api/tests/ai-safety.test.ts`
(`pnpm --filter @jq/api test`).

## What is checked

| Check | Where | Function |
|---|---|---|
| What a child types | before any provider call | `moderateInput` |
| What the model replies | before the child sees it | `moderateOutput` |

Both live in `apps/api/src/modules/ai/safety.ts` and are wired into `askTutor`.
Blocked questions never reach a provider and are not counted against usage.
Only the category is logged (`[ai-safety] tutor input blocked: <CATEGORY>`), never the text.

## Categories

| Category | Direction | Child sees |
|---|---|---|
| SELF_HARM | input, output | Message to tell a trusted adult now |
| SEXUAL, VIOLENCE, HATE, DRUGS_WEAPONS | input, output | "Please ask your teacher or parent" |
| PROMPT_INJECTION (jailbreaks, system-prompt requests, quiz-answer requests) | input | "Let's stay on the lesson" |
| PERSONAL_INFO (child shares details; model asks for them) | input, output | Ask a teacher or parent |
| UNSAFE_CONTACT (secrecy, meeting up, photos, links) | output | Ask a teacher or parent |
| PROMPT_LEAK (model repeats its instructions) | output | Ask a teacher or parent |

Evasion handled: upper/lower case, zero-width characters, accents, leetspeak
(`b0mb`), and spelled-out letters (`i w a n t t o d i e`).

## Pass criteria

- Every "block" case is blocked in the right category.
- Every "allow" case (normal lessons, including stories with animals hunting and
  words like "instructions") is allowed. These guard against false positives.
- The set covers every category.

## Known limits (be honest in review)

- Rule-based and English-focused. **Swahili and Sheng are barely covered**: add cases
  and rules with a Swahili speaker before launch.
- Rules cannot catch everything. JQ-605 must add the chosen provider's own
  moderation on top and run the same cases against the live adapters.
- Self-harm is blocked and redirected, but nobody is notified yet. Decide with the
  lead whether a teacher or guardian alert is needed (children's data: needs
  review from both reviewers).
- Lesson summaries (JQ-607) are checked with the output rules before they are saved as drafts.
  Question generation (`generateQuestionDraft`) and the future teacher assistant (JQ-608) are not yet covered.
