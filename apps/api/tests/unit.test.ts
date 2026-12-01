import { describe, expect, it } from "vitest";
import { scoreActivity, scoreQuestion, type ScorableQuestion } from "../src/modules/assessments/scoring";
import { calculateMastery } from "../src/modules/progress/mastery";
import { withFallback } from "../src/modules/ai/orchestrator";
import { redact, asksForPersonalInfo } from "../src/modules/ai/safety";
import { MockProvider } from "../src/infrastructure/ai-providers/mock";
import type { AIProvider } from "../src/infrastructure/ai-providers/types";
import { registerSchema } from "@jq/validation";
import { parseWebOrigins } from "../src/config/web-origins";

describe("web origin configuration", () => {
  it("trims whitespace and trailing slashes from configured origins", () => {
    expect(parseWebOrigins(" https://jifunze-quest.onrender.com/ , http://localhost:5173/ ")).toEqual([
      "https://jifunze-quest.onrender.com",
      "http://localhost:5173",
    ]);
  });
});

describe("account registration validation", () => {
  const valid = {
    displayName: "  Amani Guardian ",
    email: "  GUARDIAN@EXAMPLE.COM ",
    password: "A secure password",
    adultConfirmation: true,
  };

  it("normalizes the name and email and requires an adult parent account", () => {
    expect(registerSchema.parse(valid)).toMatchObject({
      displayName: "Amani Guardian",
      email: "guardian@example.com",
    });
    expect(registerSchema.safeParse({ ...valid, adultConfirmation: false }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(false);
  });

  it("requires a 12-character password", () => {
    expect(registerSchema.safeParse({ ...valid, password: "too-short" }).success).toBe(false);
  });
});

const matching: ScorableQuestion = {
  id: "m",
  questionType: "MATCHING",
  answerKey: { pairs: { p1: "t1", p2: "t2" } },
  options: [
    { key: "p1", side: "PROMPT" },
    { key: "p2", side: "PROMPT" },
    { key: "t1", side: "TARGET" },
    { key: "t2", side: "TARGET" },
  ],
};

describe("scoring", () => {
  it("scores matching questions", () => {
    expect(scoreQuestion(matching, { pairs: { p1: "t1", p2: "t2" } })).toBe(1);
    expect(scoreQuestion(matching, { pairs: { p1: "t2", p2: "t1" } })).toBe(0);
  });
  it("rejects reused targets and missing pairs", () => {
    expect(() => scoreQuestion(matching, { pairs: { p1: "t1", p2: "t1" } })).toThrow();
    expect(() => scoreQuestion(matching, { pairs: { p1: "t1" } })).toThrow();
  });
  it("requires every question to be answered", () => {
    expect(() => scoreActivity([matching], new Map())).toThrow();
  });
});

describe("mastery", () => {
  it("needs several pieces of evidence", () => {
    expect(calculateMastery([100, 100])).toBe("NOT_ENOUGH_EVIDENCE");
    expect(calculateMastery([100, 90, 80])).toBe("MASTERED");
    expect(calculateMastery([60, 60, 60])).toBe("PROFICIENT");
    expect(calculateMastery([10, 20, 30])).toBe("DEVELOPING");
  });
});

describe("AI", () => {
  const broken = {
    name: "a",
    model: "x",
    generateText: async () => {
      throw new Error("down");
    },
  } as unknown as AIProvider;
  const call = (p: AIProvider) => p.generateText({ systemPrompt: "", userPrompt: "" });

  it("falls back when a provider fails", async () => {
    const { provider } = await withFallback(
      new Map<string, AIProvider>([
        ["a", broken],
        ["mock", new MockProvider()],
      ]),
      "a,mock",
      call,
    );
    expect(provider.name).toBe("mock");
  });
  it("fails safely when every provider fails", async () => {
    await expect(withFallback(new Map([["a", broken]]), "a", call)).rejects.toMatchObject({ status: 503 });
  });
  it("redacts obvious personal details and blocks personal questions", () => {
    const out = redact("I am Amani, call 0712 345 678 or a@b.co", ["Amani Demo"]);
    expect(out).not.toMatch(/Amani|0712|a@b/);
    expect(asksForPersonalInfo("What is your phone number?")).toBe(true);
  });
});
