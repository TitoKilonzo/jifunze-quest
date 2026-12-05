import { describe, expect, it } from "vitest";
import { lessonReviewSchema } from "@jq/validation";
import { summarizeLessonApprovals, unapprovedLessonCount } from "../src/modules/curriculum/lesson-approval";

describe("lessonReviewSchema (JQ-208)", () => {
  it("accepts APPROVED and REJECTED with optional notes", () => {
    expect(lessonReviewSchema.safeParse({ decision: "APPROVED" }).success).toBe(true);
    expect(
      lessonReviewSchema.safeParse({ decision: "REJECTED", reviewNote: "Check typo in activity 1" }).success,
    ).toBe(true);
  });

  it("rejects unknown decisions, extra fields, and oversized notes", () => {
    expect(lessonReviewSchema.safeParse({ decision: "PENDING" }).success).toBe(false);
    expect(lessonReviewSchema.safeParse({ decision: "APPROVED", extra: true }).success).toBe(false);
    expect(
      lessonReviewSchema.safeParse({ decision: "REJECTED", reviewNote: "a".repeat(501) }).success,
    ).toBe(false);
  });
});

describe("lesson approval readiness (JQ-208)", () => {
  it("counts approved, rejected, and pending lessons accurately", () => {
    const summary = summarizeLessonApprovals([
      { latestDecision: "APPROVED" },
      { latestDecision: "REJECTED" },
      { latestDecision: null },
      { latestDecision: "APPROVED" },
    ]);
    expect(summary).toEqual({
      totalLessons: 4,
      approvedLessons: 2,
      rejectedLessons: 1,
      pendingLessons: 1,
    });
    expect(
      unapprovedLessonCount([
        { latestDecision: "APPROVED" },
        { latestDecision: "REJECTED" },
        { latestDecision: null },
      ]),
    ).toBe(2);
  });

  it("returns zero unapproved when every lesson is approved or when empty", () => {
    expect(unapprovedLessonCount([{ latestDecision: "APPROVED" }, { latestDecision: "APPROVED" }])).toBe(0);
    expect(unapprovedLessonCount([])).toBe(0);
  });
});
