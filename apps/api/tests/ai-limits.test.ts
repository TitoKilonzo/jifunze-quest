import { describe, expect, it } from "vitest";
import { estimateCost, modelKey, parsePricing } from "../src/modules/ai/pricing";
import { isOverLimit } from "../src/modules/ai/limit-rules";
import { firstProvider } from "../src/modules/ai/orchestrator";
import { MockProvider } from "../src/infrastructure/ai-providers/mock";
import type { AIProvider } from "../src/infrastructure/ai-providers/types";

const limits = { perUser: 20, platform: 500 };

describe("JQ-611 hard limits", () => {
  it("allows a learner under both limits", () => {
    expect(isOverLimit({ mine: 19, all: 499 }, limits)).toBe(false);
  });
  it("blocks exactly at the per-learner limit", () => {
    expect(isOverLimit({ mine: 20, all: 0 }, limits)).toBe(true);
  });
  it("blocks exactly at the platform limit", () => {
    expect(isOverLimit({ mine: 0, all: 500 }, limits)).toBe(true);
  });
  it("blocks everything when a limit is set to zero", () => {
    expect(isOverLimit({ mine: 0, all: 0 }, { perUser: 0, platform: 500 })).toBe(true);
  });
});

describe("JQ-611 cost estimates", () => {
  const pricing = parsePricing('{"openai/gpt-x":{"inputPer1M":2,"outputPer1M":8}}');
  it("prices input and output tokens separately", () => {
    // 1,000 in * $2/M + 500 out * $8/M = 0.002 + 0.004
    expect(estimateCost(pricing, "openai/gpt-x", { inputTokens: 1000, outputTokens: 500 })).toBe(0.006);
  });
  it("estimates zero for a model with no price instead of guessing", () => {
    expect(estimateCost(pricing, "other/model", { inputTokens: 1000, outputTokens: 1000 })).toBe(0);
  });
  it("estimates zero for the mock provider", () => {
    expect(estimateCost(pricing, modelKey("mock", "mock-1"), { inputTokens: 5, outputTokens: 5 })).toBe(0);
  });
  it("rounds to the 6 decimal places the database stores", () => {
    expect(estimateCost(pricing, "openai/gpt-x", { inputTokens: 1, outputTokens: 1 })).toBe(0.00001);
  });
  it("accepts an empty setting and rejects bad prices", () => {
    expect(parsePricing("")).toEqual({});
    expect(parsePricing("{}")).toEqual({});
    expect(() => parsePricing('{"a/b":{"inputPer1M":-1,"outputPer1M":1}}')).toThrow();
    expect(() => parsePricing("not json")).toThrow();
  });
});

describe("JQ-611 provider choice for the reservation", () => {
  it("picks the first configured provider in the route", () => {
    const mock = new MockProvider();
    const registry = new Map<string, AIProvider>([["mock", mock]]);
    expect(firstProvider(registry, "missing, mock")).toBe(mock);
  });
  it("returns undefined when nothing in the route is configured", () => {
    expect(firstProvider(new Map(), "a,b")).toBeUndefined();
  });
});
