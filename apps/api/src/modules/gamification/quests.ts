import { z } from "zod";

/**
 * JQ-505: quest rules are data (Quest.criteria), not code. Progress is always worked out
 * on the server from records the server wrote (graded attempts, lesson progress, XP).
 * Nothing the browser sends can move a quest forward.
 */
export const questCriteriaSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("passed_activities"),
    count: z.number().int().min(1),
    rewardXp: z.number().int().min(0).optional(),
  }),
  z.object({
    type: z.literal("completed_lessons"),
    count: z.number().int().min(1),
    rewardXp: z.number().int().min(0).optional(),
  }),
  z.object({
    type: z.literal("xp_earned"),
    points: z.number().int().min(1),
    rewardXp: z.number().int().min(0).optional(),
  }),
]);
export type QuestCriteria = z.infer<typeof questCriteriaSchema>;

export type LearnerStats = { passedActivities: number; completedLessons: number; xpEarned: number };

export type QuestProgress = {
  current: number;
  target: number;
  percent: number;
  complete: boolean;
  rewardXp: number;
};

/** Returns null when the stored criteria are not a rule we understand, so a bad row never crashes the page. */
export function evaluateQuest(criteria: unknown, stats: LearnerStats): QuestProgress | null {
  const parsed = questCriteriaSchema.safeParse(criteria);
  if (!parsed.success) return null;
  const c = parsed.data;
  const target = c.type === "xp_earned" ? c.points : c.count;
  const actual =
    c.type === "passed_activities"
      ? stats.passedActivities
      : c.type === "completed_lessons"
        ? stats.completedLessons
        : stats.xpEarned;
  const current = Math.min(Math.max(actual, 0), target);
  return {
    current,
    target,
    percent: Math.floor((current / target) * 100),
    complete: current >= target,
    rewardXp: c.rewardXp ?? 0,
  };
}
