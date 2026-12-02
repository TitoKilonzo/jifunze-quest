import type { LeaderboardPreferenceInput } from "@jq/validation";
import type { LeaderboardEntry, LeaderboardView } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";

function anonymousAlias(userId: string, savedAlias: string | null) {
  const clean = savedAlias?.trim();
  if (clean) return clean;
  return `Learner #${userId.slice(-4).toUpperCase()}`;
}

/**
 * JQ-509: optional, opt-in leaderboard.
 * Never returns displayName, email, schoolIssuedId, userId, or assessment scores.
 */
export async function getLearnerLeaderboard(learnerId: string): Promise<LeaderboardView> {
  const me = await prisma.user.findUnique({
    where: { id: learnerId },
    select: {
      id: true,
      leaderboardOptIn: true,
      leaderboardAlias: true,
      classrooms: {
        where: { memberType: "LEARNER" },
        select: { classroomId: true, classroom: { select: { name: true } } },
      },
    },
  });
  if (!me) throw notFound("Learner");

  const classroomIds = me.classrooms.map((c) => c.classroomId);
  const scopeLabel =
    me.classrooms.length === 1
      ? `${me.classrooms[0]!.classroom.name} (opt-in only)`
      : classroomIds.length > 1
        ? "Your classrooms (opt-in only)"
        : "Platform learners (opt-in only)";

  if (!me.leaderboardOptIn) {
    return {
      optedIn: false,
      alias: me.leaderboardAlias,
      scopeLabel,
      entries: [],
    };
  }

  const [peers, levels] = await Promise.all([
    prisma.user.findMany({
      where: {
        status: "ACTIVE",
        erasedAt: null,
        leaderboardOptIn: true,
        roles: { some: { role: { name: "LEARNER" } } },
        ...(classroomIds.length > 0
          ? { classrooms: { some: { classroomId: { in: classroomIds }, memberType: "LEARNER" } } }
          : {}),
      },
      select: { id: true, leaderboardAlias: true },
      take: 100,
    }),
    prisma.level.findMany({ orderBy: { xpThreshold: "asc" } }),
  ]);

  const peerIds = peers.map((p) => p.id);
  const xpGroups = peerIds.length
    ? await prisma.xpTransaction.groupBy({
        by: ["learnerId"],
        where: { learnerId: { in: peerIds } },
        _sum: { points: true },
      })
    : [];
  const xpByLearner = new Map(xpGroups.map((g) => [g.learnerId, g._sum.points ?? 0]));

  const sorted = peers
    .map((p) => {
      const totalXp = xpByLearner.get(p.id) ?? 0;
      const level = [...levels].reverse().find((l) => l.xpThreshold <= totalXp)?.name ?? null;
      return {
        id: p.id,
        alias: anonymousAlias(p.id, p.leaderboardAlias),
        totalXp,
        level,
        isYou: p.id === learnerId,
      };
    })
    .sort((a, b) => b.totalXp - a.totalXp || a.alias.localeCompare(b.alias))
    .slice(0, 25);

  const entries: LeaderboardEntry[] = sorted.map((item, idx) => ({
    rank: idx + 1,
    alias: item.alias,
    totalXp: item.totalXp,
    level: item.level,
    isYou: item.isYou,
  }));

  return {
    optedIn: true,
    alias: me.leaderboardAlias,
    scopeLabel,
    entries,
  };
}

export async function updateLeaderboardPreference(learnerId: string, input: LeaderboardPreferenceInput) {
  const updated = await prisma.user.update({
    where: { id: learnerId },
    data: {
      leaderboardOptIn: input.optedIn,
      ...(input.alias !== undefined ? { leaderboardAlias: input.alias } : {}),
    },
    select: { leaderboardOptIn: true, leaderboardAlias: true },
  });
  return {
    optedIn: updated.leaderboardOptIn,
    alias: updated.leaderboardAlias,
  };
}
