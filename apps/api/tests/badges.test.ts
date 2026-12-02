import { describe, expect, it } from "vitest";
import { badgeCriteriaSchema, evaluateBadge } from "../src/modules/gamification/badges";

const none = { passedActivities: 0, completedLessons: 0, xpEarned: 0, questsCompleted: 0, bestScore: 0 };

describe("JQ-506 rule-driven badges", () => {
  it("the two seeded rules behave like the old hard-coded badges", () => {
    // FIRST_QUEST: passed one activity. PERFECT_SCORE: scored 100.
    expect(evaluateBadge({ type: "passed_activity", count: 1 }, { ...none, passedActivities: 1 })?.met).toBe(true);
    expect(evaluateBadge({ type: "passed_activity", count: 1 }, none)?.met).toBe(false);
    expect(evaluateBadge({ type: "score", value: 100 }, { ...none, bestScore: 100 })?.met).toBe(true);
    expect(evaluateBadge({ type: "score", value: 100 }, { ...none, bestScore: 99 })?.met).toBe(false);
  });
  it("is decided by the rule data, so a different number changes the result", () => {
    const stats = { ...none, passedActivities: 3 };
    expect(evaluateBadge({ type: "passed_activity", count: 3 }, stats)?.met).toBe(true);
    expect(evaluateBadge({ type: "passed_activity", count: 4 }, stats)?.met).toBe(false);
  });
  it("supports lessons, XP and quests rules", () => {
    expect(evaluateBadge({ type: "completed_lessons", count: 2 }, { ...none, completedLessons: 2 })?.met).toBe(true);
    expect(evaluateBadge({ type: "xp_earned", points: 50 }, { ...none, xpEarned: 49 })?.met).toBe(false);
    expect(evaluateBadge({ type: "quests_completed", count: 1 }, { ...none, questsCompleted: 1 })?.met).toBe(true);
  });
  it("reports progress capped at the target, with a plain description", () => {
    const p = evaluateBadge({ type: "passed_activity", count: 3 }, { ...none, passedActivities: 9 });
    expect(p).toEqual({ current: 3, target: 3, met: true, description: "Pass 3 different activities" });
    expect(evaluateBadge({ type: "score", value: 100 }, none)?.description).toBe("Score 100% or more on an activity");
  });
  it("returns null for rules it does not understand instead of throwing", () => {
    expect(evaluateBadge({ type: "mystery" }, none)).toBeNull();
    expect(evaluateBadge({ type: "score", value: 0 }, none)).toBeNull();
    expect(evaluateBadge({ type: "score", value: 101 }, none)).toBeNull();
    expect(evaluateBadge(null, none)).toBeNull();
  });
  it("only accepts known rule types", () => {
    expect(badgeCriteriaSchema.safeParse({ type: "passed_activity", count: 0 }).success).toBe(false);
  });
});
