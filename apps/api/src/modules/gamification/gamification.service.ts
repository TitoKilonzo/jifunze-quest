import { prisma, type Tx } from "../../infrastructure/database/prisma";
import { requireLearnerPurpose } from "../schools/consent-policy";
import { evaluateQuest, type LearnerStats } from "./quests";
import { evaluateBadge, type BadgeStats } from "./badges";
import { aggregateLearnerStatsBetween } from "./learner-stats";

/** Only the server calls this, and only after server-side grading. */
export async function rewardPassedActivity(
  tx: Tx,
  input: { learnerId: string; activityId: string; stableKey?: string | null; points: number },
) {
  const { learnerId, activityId, stableKey, points } = input;
  const sourceId = stableKey ?? activityId;
  const candidates = stableKey && stableKey !== activityId ? [stableKey, activityId] : [activityId];
  const existing = await tx.xpTransaction.findFirst({
    where: { learnerId, sourceType: "ACTIVITY", sourceId: { in: candidates } },
    select: { id: true },
  });
  let xpAwarded = 0;
  if (!existing) {
    // The unique (learner, sourceType, sourceId) constraint makes this once-only across curriculum versions.
    const xp = await tx.xpTransaction.createMany({
      data: [{ learnerId, sourceType: "ACTIVITY", sourceId, points }],
      skipDuplicates: true,
    });
    xpAwarded = xp.count ? points : 0;
  }

  // JQ-506: which badges are earned is decided by each badge's own rule, not by a list of codes here.
  const newBadges = await awardEarnedBadges(tx, learnerId);
  return { xpAwarded, newBadges };
}

export async function gamificationSummary(learnerId: string) {
  const [sum, badges, levels] = await Promise.all([
    prisma.xpTransaction.aggregate({ where: { learnerId }, _sum: { points: true } }),
    prisma.learnerBadge.findMany({
      where: { learnerId },
      orderBy: { awardedAt: "asc" },
      select: { awardedAt: true, badge: { select: { code: true, name: true } } },
    }),
    prisma.level.findMany({ orderBy: { xpThreshold: "asc" } }),
  ]);
  const totalXp = sum._sum.points ?? 0;
  const level = [...levels].reverse().find((l) => l.xpThreshold <= totalXp)?.name ?? null;
  const next = levels.find((l) => l.xpThreshold > totalXp);
  return {
    totalXp,
    level,
    nextLevel: next ? { name: next.name, xpThreshold: next.xpThreshold } : null,
    badges: badges.map((b) => ({ code: b.badge.code, name: b.badge.name, awardedAt: b.awardedAt })),
  };
}

async function learnerStats(tx: Tx, learnerId: string): Promise<LearnerStats & BadgeStats> {
  const [passed, lessons, xp, quests, best] = await Promise.all([
    tx.assessmentAttempt.findMany({
      where: { learnerId, result: { is: { passed: true } } },
      select: { activityId: true },
      distinct: ["activityId"],
    }),
    tx.lessonProgress.count({ where: { learnerId, completionStatus: "COMPLETED" } }),
    // Quest and challenge rewards are left out so finishing one can never help finish another.
    tx.xpTransaction.aggregate({
      where: { learnerId, sourceType: { notIn: ["QUEST", "CHALLENGE"] } },
      _sum: { points: true },
    }),
    tx.questAssignment.count({ where: { learnerId, status: "COMPLETED" } }),
    tx.assessmentResult.aggregate({ where: { passed: true, attempt: { is: { learnerId } } }, _max: { score: true } }),
  ]);
  return {
    passedActivities: passed.length,
    completedLessons: lessons,
    xpEarned: xp._sum.points ?? 0,
    questsCompleted: quests,
    bestScore: best._max.score ?? 0,
  };
}

/**
 * Works out every quest for this learner on the server: assigns any quest not yet assigned,
 * marks newly met quests COMPLETED (once), and pays the optional XP reward (once).
 * Safe to call repeatedly and from parallel requests.
 */
export async function syncQuests(tx: Tx, learnerId: string) {
  const quests = await tx.quest.findMany({ orderBy: { title: "asc" } });
  if (!quests.length) return { quests: [], newlyCompleted: [] as string[] };
  await tx.questAssignment.createMany({
    data: quests.map((q) => ({ questId: q.id, learnerId })),
    skipDuplicates: true,
  });
  const [stats, assignments] = await Promise.all([
    learnerStats(tx, learnerId),
    tx.questAssignment.findMany({ where: { learnerId } }),
  ]);
  const status = new Map(assignments.map((a) => [a.questId, a.status]));

  const out = [];
  const newlyCompleted: string[] = [];
  for (const q of quests) {
    const progress = evaluateQuest(q.criteria, stats);
    if (!progress) continue; // unreadable rule: hide it rather than guess
    let current = status.get(q.id) ?? "ASSIGNED";
    if (progress.complete && current === "ASSIGNED") {
      // The status guard makes completion happen once even if two requests race.
      const done = await tx.questAssignment.updateMany({
        where: { questId: q.id, learnerId, status: "ASSIGNED" },
        data: { status: "COMPLETED" },
      });
      current = "COMPLETED";
      if (done.count) {
        newlyCompleted.push(q.title);
        if (progress.rewardXp > 0) {
          await tx.xpTransaction.createMany({
            data: [{ learnerId, sourceType: "QUEST", sourceId: q.id, points: progress.rewardXp }],
            skipDuplicates: true,
          });
        }
      }
    }
    out.push({
      id: q.id,
      title: q.title,
      description: q.description,
      status: current,
      progress: { current: progress.current, target: progress.target, percent: progress.percent },
      rewardXp: progress.rewardXp,
    });
  }
  return { quests: out, newlyCompleted };
}

export async function listQuests(learnerId: string) {
  await requireLearnerPurpose(learnerId, "learning_progress");
  return prisma.$transaction((tx) => syncQuests(tx, learnerId));
}

/** Awards every badge whose rule the learner now meets, once. Returns the names of new badges. */
export async function awardEarnedBadges(tx: Tx, learnerId: string): Promise<string[]> {
  const [badges, owned, stats] = await Promise.all([
    tx.badge.findMany({ orderBy: { name: "asc" } }),
    tx.learnerBadge.findMany({ where: { learnerId }, select: { badgeId: true } }),
    learnerStats(tx, learnerId),
  ]);
  const have = new Set(owned.map((o) => o.badgeId));
  const newBadges: string[] = [];
  for (const badge of badges) {
    if (have.has(badge.id)) continue;
    if (!evaluateBadge(badge.criteria, stats)?.met) continue;
    // The (learner, badge) primary key makes this once-only even if two requests race.
    const added = await tx.learnerBadge.createMany({ data: [{ learnerId, badgeId: badge.id }], skipDuplicates: true });
    if (added.count) newBadges.push(badge.name);
  }
  return newBadges;
}

/** The achievements screen: every badge, whether it is earned, and progress towards the rest. */
export async function listAchievements(learnerId: string) {
  await requireLearnerPurpose(learnerId, "learning_progress");
  return prisma.$transaction(async (tx) => {
    await syncQuests(tx, learnerId); // so quest-based badges are up to date
    const newlyEarned = await awardEarnedBadges(tx, learnerId);
    const [badges, owned, stats] = await Promise.all([
      tx.badge.findMany({ orderBy: { name: "asc" } }),
      tx.learnerBadge.findMany({ where: { learnerId } }),
      learnerStats(tx, learnerId),
    ]);
    const awardedAt = new Map(owned.map((o) => [o.badgeId, o.awardedAt]));
    const achievements = [];
    for (const badge of badges) {
      const progress = evaluateBadge(badge.criteria, stats);
      if (!progress) continue; // unreadable rule: hide it rather than guess
      const earnedAt = awardedAt.get(badge.id);
      achievements.push({
        code: badge.code,
        name: badge.name,
        description: progress.description,
        earned: Boolean(earnedAt),
        awardedAt: earnedAt ?? null,
        progress: { current: progress.current, target: progress.target },
      });
    }
    return { achievements, newlyEarned };
  });
}

/** Same numbers as learnerStats, but only for records made inside [from, to]. Used by classroom challenges (JQ-508). */
export async function learnerStatsBetween(tx: Tx, learnerId: string, from: Date, to: Date): Promise<LearnerStats> {
  const stats = await learnerStatsBetweenMany(tx, [learnerId], from, to);
  return stats.get(learnerId)!;
}

export async function learnerStatsBetweenMany(tx: Tx, learnerIds: string[], from: Date, to: Date) {
  const ids = [...new Set(learnerIds)];
  if (!ids.length) return new Map<string, LearnerStats>();
  const [passed, lessons, xp] = await Promise.all([
    tx.assessmentAttempt.findMany({
      where: {
        learnerId: { in: ids },
        result: { is: { passed: true, gradedAt: { gte: from, lte: to } } },
      },
      select: { learnerId: true, activityId: true },
      distinct: ["learnerId", "activityId"],
    }),
    tx.lessonProgress.groupBy({
      by: ["learnerId"],
      where: {
        learnerId: { in: ids },
        completionStatus: "COMPLETED",
        updatedAt: { gte: from, lte: to },
      },
      _count: { _all: true },
    }),
    tx.xpTransaction.groupBy({
      by: ["learnerId"],
      where: {
        learnerId: { in: ids },
        sourceType: { notIn: ["QUEST", "CHALLENGE"] },
        createdAt: { gte: from, lte: to },
      },
      _sum: { points: true },
    }),
  ]);
  return aggregateLearnerStatsBetween(
    ids,
    passed,
    lessons.map((row) => ({ learnerId: row.learnerId, count: row._count._all })),
    xp.map((row) => ({ learnerId: row.learnerId, points: row._sum.points })),
  );
}
