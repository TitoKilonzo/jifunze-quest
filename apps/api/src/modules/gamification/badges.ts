import { z } from "zod";

/**
 * JQ-506: badge rules are data (Badge.criteria), not code. Adding or changing a badge means
 * changing a database row, never editing a hard-coded badge code. Progress comes only from
 * records the server wrote, so nothing the browser sends can earn a badge.
 */
export const badgeCriteriaSchema = z.discriminatedUnion("type", [
  /** Distinct activities passed. */
  z.object({ type: z.literal("passed_activity"), count: z.number().int().min(1) }),
  /** Best score (percent) on a passed activity is at least this. */
  z.object({ type: z.literal("score"), value: z.number().int().min(1).max(100) }),
  z.object({ type: z.literal("completed_lessons"), count: z.number().int().min(1) }),
  z.object({ type: z.literal("xp_earned"), points: z.number().int().min(1) }),
  z.object({ type: z.literal("quests_completed"), count: z.number().int().min(1) }),
]);
export type BadgeCriteria = z.infer<typeof badgeCriteriaSchema>;

export type BadgeStats = {
  passedActivities: number;
  completedLessons: number;
  xpEarned: number;
  questsCompleted: number;
  bestScore: number;
};

export type BadgeProgress = { current: number; target: number; met: boolean; description: string };

/** Returns null for a rule it does not understand, so one bad row never breaks the screen or awarding. */
export function evaluateBadge(criteria: unknown, stats: BadgeStats): BadgeProgress | null {
  const parsed = badgeCriteriaSchema.safeParse(criteria);
  if (!parsed.success) return null;
  const c = parsed.data;
  let actual: number;
  let target: number;
  let description: string;
  switch (c.type) {
    case "passed_activity":
      actual = stats.passedActivities;
      target = c.count;
      description = c.count === 1 ? "Pass an activity" : `Pass ${c.count} different activities`;
      break;
    case "score":
      actual = stats.bestScore;
      target = c.value;
      description = `Score ${c.value}% or more on an activity`;
      break;
    case "completed_lessons":
      actual = stats.completedLessons;
      target = c.count;
      description = c.count === 1 ? "Finish a lesson" : `Finish ${c.count} lessons`;
      break;
    case "xp_earned":
      actual = stats.xpEarned;
      target = c.points;
      description = `Earn ${c.points} XP`;
      break;
    case "quests_completed":
      actual = stats.questsCompleted;
      target = c.count;
      description = c.count === 1 ? "Complete a quest" : `Complete ${c.count} quests`;
      break;
  }
  const current = Math.min(Math.max(actual, 0), target);
  return { current, target, met: current >= target, description };
}
