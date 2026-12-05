import { Prisma } from "@prisma/client";
import type { LeaderboardPreferenceInput } from "@jq/validation";
import type { LeaderboardEntry, LeaderboardView } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";
import { requireLearnerPurpose } from "../schools/consent-policy";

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
  await requireLearnerPurpose(learnerId, "learning_progress");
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
        : "Join a classroom to see its opt-in leaderboard";

  if (!me.leaderboardOptIn) {
    return {
      optedIn: false,
      alias: me.leaderboardAlias,
      scopeLabel,
      entries: [],
    };
  }

  if (!classroomIds.length) {
    return { optedIn: true, alias: me.leaderboardAlias, scopeLabel, entries: [] };
  }

  const [rankedPeers, levels] = await Promise.all([
    prisma.$queryRaw<{ id: string; alias: string | null; totalXp: bigint | number; rank: bigint | number }[]>`
      WITH eligible AS (
        SELECT
          u.id,
          u.leaderboard_alias AS alias,
          COALESCE(SUM(x.points), 0)::bigint AS total_xp
        FROM users u
        INNER JOIN user_roles ur ON ur.user_id = u.id
        INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'LEARNER'
        LEFT JOIN xp_transactions x ON x.learner_id = u.id
        WHERE u.status = 'ACTIVE'
          AND u.erased_at IS NULL
          AND u.leaderboard_opt_in = TRUE
          -- EXISTS avoids multiplying XP for learners in multiple scoped classrooms.
          AND EXISTS (
            SELECT 1
            FROM classroom_members cm
            WHERE cm.user_id = u.id
              AND cm.member_type = 'LEARNER'
              AND cm.classroom_id IN (${Prisma.join(classroomIds)})
          )
          AND EXISTS (
            SELECT 1 FROM guardian_relationships gr WHERE gr.learner_id = u.id
          )
          AND NOT EXISTS (
            SELECT 1
            FROM guardian_relationships gr
            LEFT JOIN LATERAL (
              SELECT cr.granted
              FROM consent_records cr
              WHERE cr.learner_id = gr.learner_id
                AND cr.guardian_id = gr.guardian_id
                AND cr.purpose = 'learning_progress'
              ORDER BY cr.recorded_at DESC, cr.id DESC
              LIMIT 1
            ) latest ON TRUE
            WHERE gr.learner_id = u.id
              AND COALESCE(latest.granted, FALSE) = FALSE
          )
        GROUP BY u.id, u.leaderboard_alias
      ),
      ranked AS (
        SELECT
          id,
          alias,
          total_xp AS "totalXp",
          ROW_NUMBER() OVER (
            ORDER BY total_xp DESC, COALESCE(alias, 'Learner #' || RIGHT(id, 4)) ASC, id ASC
          ) AS rank
        FROM eligible
      )
      SELECT id, alias, "totalXp", rank
      FROM ranked
      WHERE rank <= 25
      ORDER BY rank
    `,
    prisma.level.findMany({ orderBy: { xpThreshold: "asc" } }),
  ]);
  const entries: LeaderboardEntry[] = rankedPeers.map((peer) => {
    const totalXp = Number(peer.totalXp);
    const level = [...levels].reverse().find((candidate) => candidate.xpThreshold <= totalXp)?.name ?? null;
    return {
      rank: Number(peer.rank),
      alias: anonymousAlias(peer.id, peer.alias),
      totalXp,
      level,
      isYou: peer.id === learnerId,
    };
  });

  return {
    optedIn: true,
    alias: me.leaderboardAlias,
    scopeLabel,
    entries,
  };
}

export async function updateLeaderboardPreference(learnerId: string, input: LeaderboardPreferenceInput) {
  await requireLearnerPurpose(learnerId, "learning_progress");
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
