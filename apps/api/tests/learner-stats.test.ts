import { describe, expect, it } from "vitest";
import { aggregateLearnerStatsBetween } from "../src/modules/gamification/learner-stats";

describe("batched learner challenge stats", () => {
  it("aggregates distinct passed activities and grouped progress for every learner", () => {
    const stats = aggregateLearnerStatsBetween(
      ["learner-a", "learner-b"],
      [
        { learnerId: "learner-a", activityId: "activity-1" },
        { learnerId: "learner-a", activityId: "activity-2" },
        { learnerId: "learner-b", activityId: "activity-3" },
      ],
      [{ learnerId: "learner-a", count: 2 }],
      [{ learnerId: "learner-a", points: 15 }],
    );

    expect(stats.get("learner-a")).toEqual({ passedActivities: 2, completedLessons: 2, xpEarned: 15 });
    expect(stats.get("learner-b")).toEqual({ passedActivities: 1, completedLessons: 0, xpEarned: 0 });
  });

  it("returns an empty result for no learners", () => {
    expect(aggregateLearnerStatsBetween([], [], [], []).size).toBe(0);
  });
});
