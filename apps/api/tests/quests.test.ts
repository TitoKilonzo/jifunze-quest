import { describe, expect, it } from "vitest";
import { evaluateQuest, questCriteriaSchema } from "../src/modules/gamification/quests";

const none = { passedActivities: 0, completedLessons: 0, xpEarned: 0 };

describe("JQ-505 quest rules", () => {
  it("starts at zero and is not complete", () => {
    expect(evaluateQuest({ type: "passed_activities", count: 3 }, none)).toEqual({
      current: 0,
      target: 3,
      percent: 0,
      complete: false,
      rewardXp: 0,
    });
  });
  it("shows partial progress as a whole percentage", () => {
    const p = evaluateQuest({ type: "passed_activities", count: 3 }, { ...none, passedActivities: 1 });
    expect(p).toMatchObject({ current: 1, target: 3, percent: 33, complete: false });
  });
  it("completes exactly at the target and never goes above it", () => {
    const p = evaluateQuest({ type: "completed_lessons", count: 2, rewardXp: 10 }, { ...none, completedLessons: 5 });
    expect(p).toEqual({ current: 2, target: 2, percent: 100, complete: true, rewardXp: 10 });
  });
  it("supports an XP target", () => {
    expect(evaluateQuest({ type: "xp_earned", points: 50 }, { ...none, xpEarned: 60 })?.complete).toBe(true);
    expect(evaluateQuest({ type: "xp_earned", points: 50 }, { ...none, xpEarned: 49 })?.complete).toBe(false);
  });
  it("reads the rule from data, so a different count changes the target", () => {
    expect(evaluateQuest({ type: "passed_activities", count: 10 }, none)?.target).toBe(10);
  });
  it("ignores negative numbers", () => {
    expect(evaluateQuest({ type: "passed_activities", count: 2 }, { ...none, passedActivities: -4 })?.current).toBe(0);
  });
  it("returns null for rules it does not understand instead of throwing", () => {
    expect(evaluateQuest({ type: "something_new" }, none)).toBeNull();
    expect(evaluateQuest({ type: "passed_activities", count: 0 }, none)).toBeNull();
    expect(evaluateQuest(null, none)).toBeNull();
    expect(evaluateQuest("passed_activities", none)).toBeNull();
  });
  it("rejects negative rewards in the rule", () => {
    expect(questCriteriaSchema.safeParse({ type: "passed_activities", count: 1, rewardXp: -5 }).success).toBe(false);
  });
});
