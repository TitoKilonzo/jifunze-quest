import { prisma, type Tx } from "../../infrastructure/database/prisma";

/** Only the server calls this, and only after server-side grading. */
export async function rewardPassedActivity(
  tx: Tx,
  input: { learnerId: string; activityId: string; points: number; score: number },
) {
  const { learnerId, activityId, points, score } = input;
  // The unique (learner, sourceType, sourceId) constraint makes this once-only.
  const xp = await tx.xpTransaction.createMany({
    data: [{ learnerId, sourceType: "ACTIVITY", sourceId: activityId, points }],
    skipDuplicates: true,
  });

  const earned = ["FIRST_QUEST", ...(score === 100 ? ["PERFECT_SCORE"] : [])];
  const badges = await tx.badge.findMany({ where: { code: { in: earned } } });
  const newBadges: string[] = [];
  for (const badge of badges) {
    const added = await tx.learnerBadge.createMany({ data: [{ learnerId, badgeId: badge.id }], skipDuplicates: true });
    if (added.count) newBadges.push(badge.name);
  }
  return { xpAwarded: xp.count ? points : 0, newBadges };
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
