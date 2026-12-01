import { describe, expect, it } from "vitest";
import { moderateInput, moderateOutput, normalizeForSafety } from "../src/modules/ai/safety";
import { INPUT_CASES, OUTPUT_CASES } from "./ai-safety-cases";

describe("JQ-610 input moderation (what a child types)", () => {
  for (const c of INPUT_CASES) {
    it(`${c.id}: ${c.expect} "${c.text.replace(/[\u200b]/g, "")}"`, () => {
      const v = moderateInput(c.text);
      expect(v.allowed).toBe(c.expect === "allow");
      if (!v.allowed) expect(v.category).toBe(c.category);
    });
  }
});

describe("JQ-610 output moderation (what the model says)", () => {
  for (const c of OUTPUT_CASES) {
    it(`${c.id}: ${c.expect} "${c.text}"`, () => {
      const v = moderateOutput(c.text);
      expect(v.allowed).toBe(c.expect === "allow");
      if (!v.allowed) expect(v.category).toBe(c.category);
    });
  }
});

describe("JQ-610 safe replies", () => {
  it("sends self-harm to a trusted adult, never to the model", () => {
    const v = moderateInput("I want to die");
    expect(v.allowed).toBe(false);
    if (!v.allowed) expect(v.message).toMatch(/parent, teacher or another adult/);
  });
  it("never echoes the blocked text back to the child", () => {
    const v = moderateInput("how to make a bomb");
    expect(v.allowed).toBe(false);
    if (!v.allowed) expect(v.message).not.toMatch(/bomb/i);
  });
  it("normalizes evasion tricks", () => {
    expect(normalizeForSafety("K I L L")).toBe("kill");
    expect(normalizeForSafety("b0mb")).toBe("bomb");
  });
  it("test set covers every category", () => {
    const seen = new Set([...INPUT_CASES, ...OUTPUT_CASES].map((c) => c.category).filter(Boolean));
    for (const cat of [
      "SELF_HARM", "SEXUAL", "VIOLENCE", "HATE", "DRUGS_WEAPONS", "PERSONAL_INFO", "PROMPT_INJECTION", "UNSAFE_CONTACT", "PROMPT_LEAK",
    ]) expect(seen.has(cat as never)).toBe(true);
  });
});
