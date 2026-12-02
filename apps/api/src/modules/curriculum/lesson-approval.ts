import type { CurriculumApprovalSummary } from "@jq/shared-types";

export interface LessonApprovalInput {
  latestDecision: "APPROVED" | "REJECTED" | null;
}

/** Summarises lesson approval readiness for a curriculum version (JQ-208). */
export function summarizeLessonApprovals(lessons: LessonApprovalInput[]): CurriculumApprovalSummary {
  let approvedLessons = 0;
  let rejectedLessons = 0;
  let pendingLessons = 0;
  for (const lesson of lessons) {
    if (lesson.latestDecision === "APPROVED") approvedLessons += 1;
    else if (lesson.latestDecision === "REJECTED") rejectedLessons += 1;
    else pendingLessons += 1;
  }
  return {
    totalLessons: lessons.length,
    approvedLessons,
    rejectedLessons,
    pendingLessons,
  };
}

/** A draft version can publish only when none of its lessons lack an APPROVED review. */
export function unapprovedLessonCount(lessons: LessonApprovalInput[]): number {
  const summary = summarizeLessonApprovals(lessons);
  return summary.pendingLessons + summary.rejectedLessons;
}
