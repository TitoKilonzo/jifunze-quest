import type { LearnerStats } from "./quests";

export function aggregateLearnerStatsBetween(
  learnerIds: string[],
  passedActivities: { learnerId: string; activityId: string }[],
  completedLessons: { learnerId: string; count: number }[],
  xpTotals: { learnerId: string; points: number | null }[],
): Map<string, LearnerStats> {
  const stats = new Map(
    [...new Set(learnerIds)].map((learnerId) => [learnerId, { passedActivities: 0, completedLessons: 0, xpEarned: 0 }]),
  );
  for (const activity of passedActivities) {
    const learner = stats.get(activity.learnerId);
    if (learner) learner.passedActivities += 1;
  }
  for (const row of completedLessons) {
    const learner = stats.get(row.learnerId);
    if (learner) learner.completedLessons = row.count;
  }
  for (const row of xpTotals) {
    const learner = stats.get(row.learnerId);
    if (learner) learner.xpEarned = row.points ?? 0;
  }
  return stats;
}
