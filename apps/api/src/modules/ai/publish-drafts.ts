import { randomBytes } from "node:crypto";
import { z } from "zod";

/** Output of the question generator, as saved in AiGeneration.content (see generateQuestionDraft). */
const questionDraft = z.object({
  outcomeId: z.string().min(1),
  questions: z
    .array(
      z
        .object({
          content: z.string().min(5),
          options: z.array(z.string().min(1)).min(2).max(6),
          correctIndex: z.number().int().min(0),
        })
        .refine((q) => q.correctIndex < q.options.length),
    )
    .min(1),
});
export type QuestionDraft = z.infer<typeof questionDraft>;

export type SkipReason =
  "NOT_A_QUESTION_DRAFT" | "MOCK_OUTPUT" | "OUTCOME_NOT_IN_PUBLISHED_VERSION" | "OUTCOME_HAS_NO_LESSON";

/** The mock provider marks its output so it can never be mistaken for real content. */
const MOCK_MARK = "[MOCK DRAFT]";

/** Reads a draft's content. Returns a reason when the draft cannot be added to a curriculum. */
export function readQuestionDraft(
  content: unknown,
): { ok: true; draft: QuestionDraft } | { ok: false; reason: SkipReason } {
  const parsed = questionDraft.safeParse(content);
  if (!parsed.success) return { ok: false, reason: "NOT_A_QUESTION_DRAFT" };
  if (parsed.data.questions.some((q) => q.content.includes(MOCK_MARK))) return { ok: false, reason: "MOCK_OUTPUT" };
  return { ok: true, draft: parsed.data };
}

const opaqueKey = () => randomBytes(6).toString("base64url");

/**
 * Turn a reviewed draft question into the shape stored for a curriculum question. Option keys are
 * random, so a key can never hint at the correct answer (same rule as curriculum import).
 */
export function toQuestionData(q: QuestionDraft["questions"][number], position: number) {
  const keys = q.options.map(() => opaqueKey());
  return {
    questionType: "MULTIPLE_CHOICE" as const,
    content: q.content.trim(),
    position,
    answerKey: { correct: keys[q.correctIndex]! },
    options: {
      create: q.options.map((content, i) => ({ key: keys[i]!, content: content.trim(), side: null, position: i })),
    },
  };
}

/** Plain-language labels for the admin screen. */
export const SKIP_LABEL: Record<SkipReason, string> = {
  NOT_A_QUESTION_DRAFT: "Not a question draft (lesson summaries are for reading and are not added to lessons)",
  MOCK_OUTPUT: "Test output from the mock provider, which must not enter the curriculum",
  OUTCOME_NOT_IN_PUBLISHED_VERSION: "Made for an outcome that is not in the published version",
  OUTCOME_HAS_NO_LESSON: "The outcome has no lesson to add practice questions to",
};
