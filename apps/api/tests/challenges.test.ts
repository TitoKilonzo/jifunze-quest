import { describe, expect, it } from "vitest";
import { challengeCreateSchema } from "@jq/validation";
import { canComplete, challengeProgress, challengeState, windowEnd } from "../src/modules/gamification/challenges";

const day = 86_400_000;
const start = new Date("2026-12-01T00:00:00Z");
const end = new Date("2026-12-08T00:00:00Z");
const stats = { passedActivities: 3, completedLessons: 0, xpEarned: 0 };
const rule = { type: "passed_activities", count: 3 };

describe("JQ-508 challenge window", () => {
  it("is upcoming before the start, active inside, ended after", () => {
    expect(challengeState(new Date(start.getTime() - 1), start, end)).toBe("UPCOMING");
    expect(challengeState(start, start, end)).toBe("ACTIVE");
    expect(challengeState(end, start, end)).toBe("ACTIVE");
    expect(challengeState(new Date(end.getTime() + 1), start, end)).toBe("ENDED");
  });
  it("measures progress only up to the end of the challenge", () => {
    expect(windowEnd(new Date(end.getTime() + 5 * day), end)).toEqual(end);
    const now = new Date(start.getTime() + day);
    expect(windowEnd(now, end)).toEqual(now);
  });
  it("can be completed only while it is running", () => {
    const met = challengeProgress(rule, stats);
    expect(canComplete(met, new Date(start.getTime() + day), start, end)).toBe(true);
    expect(canComplete(met, new Date(end.getTime() + day), start, end)).toBe(false); // ended
    expect(canComplete(met, new Date(start.getTime() - day), start, end)).toBe(false); // not started
    expect(canComplete(challengeProgress(rule, { ...stats, passedActivities: 2 }), start, start, end)).toBe(false);
    expect(canComplete(null, start, start, end)).toBe(false); // unreadable rule never completes
  });
});

describe("JQ-508 teacher input", () => {
  const valid = {
    classroomId: "room1",
    title: "Math week",
    description: "Pass three activities this week.",
    criteria: rule,
    rewardXp: 10,
    startsAt: "2026-12-01T00:00:00Z",
    endsAt: "2026-12-08T00:00:00Z",
  };
  it("accepts a good challenge", () => {
    expect(challengeCreateSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects an end before the start and a challenge longer than 60 days", () => {
    expect(challengeCreateSchema.safeParse({ ...valid, endsAt: "2026-11-30T00:00:00Z" }).success).toBe(false);
    expect(challengeCreateSchema.safeParse({ ...valid, endsAt: "2027-03-01T00:00:00Z" }).success).toBe(false);
  });
  it("limits the XP reward and rejects unknown rules and extra fields", () => {
    expect(challengeCreateSchema.safeParse({ ...valid, rewardXp: 101 }).success).toBe(false);
    expect(challengeCreateSchema.safeParse({ ...valid, rewardXp: -1 }).success).toBe(false);
    expect(challengeCreateSchema.safeParse({ ...valid, criteria: { type: "mystery", count: 1 } }).success).toBe(false);
    expect(challengeCreateSchema.safeParse({ ...valid, createdById: "someone-else" }).success).toBe(false);
  });
});
