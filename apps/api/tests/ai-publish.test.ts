import { describe, expect, it } from "vitest";
import { publishDraftsSchema } from "@jq/validation";
import { readQuestionDraft, toQuestionData } from "../src/modules/ai/publish-drafts";

const good = {
  outcomeId: "o1",
  questions: [
    {
      content: "When should we wash our hands?",
      options: ["Before eating", "Never", "Only on Sunday"],
      correctIndex: 0,
    },
  ],
};

describe("JQ-609 reading drafts", () => {
  it("accepts a real question draft", () => {
    const read = readQuestionDraft(good);
    expect(read.ok).toBe(true);
  });
  it("never lets mock output into a curriculum", () => {
    const mock = {
      ...good,
      questions: [{ ...good.questions[0], content: "[MOCK DRAFT] When should we wash our hands?" }],
    };
    expect(readQuestionDraft(mock)).toEqual({ ok: false, reason: "MOCK_OUTPUT" });
  });
  it("rejects summaries and malformed drafts", () => {
    expect(readQuestionDraft({ kind: "lesson-summary", lessonId: "l1", summary: "x".repeat(40) })).toEqual({
      ok: false,
      reason: "NOT_A_QUESTION_DRAFT",
    });
    expect(readQuestionDraft({ ...good, questions: [{ ...good.questions[0], correctIndex: 9 }] }).ok).toBe(false);
    expect(readQuestionDraft(null).ok).toBe(false);
  });
});

describe("JQ-609 turning a draft question into a curriculum question", () => {
  const q = good.questions[0]!;
  it("keeps the correct answer pointing at the right option", () => {
    const data = toQuestionData(q, 3);
    const keyed = data.options.create.find((o) => o.key === data.answerKey.correct);
    expect(keyed?.content).toBe("Before eating");
    expect(data.position).toBe(3);
    expect(data.questionType).toBe("MULTIPLE_CHOICE");
  });
  it("uses random keys that do not hint at the answer", () => {
    const keys = toQuestionData(q, 0).options.create.map((o) => o.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).not.toMatch(/^[a-f0-9]$|^opt|^correct/i);
  });
  it("keeps option order", () => {
    expect(toQuestionData(q, 0).options.create.map((o) => o.content)).toEqual(q.options);
  });
});

describe("JQ-609 input", () => {
  it("needs a version label and rejects extra fields", () => {
    expect(publishDraftsSchema.safeParse({ version: "2026.2" }).success).toBe(true);
    expect(publishDraftsSchema.safeParse({ version: " " }).success).toBe(false);
    expect(publishDraftsSchema.safeParse({ version: "2", status: "PUBLISHED" }).success).toBe(false);
  });
});
