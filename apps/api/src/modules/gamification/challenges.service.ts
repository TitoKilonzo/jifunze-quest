import type { ChallengeCreateInput } from "@jq/validation";
import { prisma, type Tx } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";
import { learnerStatsBetween, learnerStatsBetweenMany } from "./gamification.service";
import { canComplete, challengeProgress, challengeState, windowEnd } from "./challenges";
import { requireLearnerPurpose, requireLearnersPurpose } from "../schools/consent-policy";

/** A teacher may only act on classrooms they teach. Any other classroom answers 404, like the rest of the API. */
async function assertTeachesClassroom(teacherId: string, classroomId: string) {
  const link = await prisma.classroomMember.findFirst({
    where: { classroomId, userId: teacherId, memberType: "TEACHER" },
    select: { classroomId: true },
  });
  if (!link) throw notFound("Classroom");
}

export async function createChallenge(teacherId: string, input: ChallengeCreateInput) {
  await assertTeachesClassroom(teacherId, input.classroomId);
  return prisma.challenge.create({
    data: {
      classroomId: input.classroomId,
      createdById: teacherId,
      title: input.title,
      description: input.description,
      criteria: input.criteria,
      rewardXp: input.rewardXp,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
    },
  });
}

export async function listClassroomChallenges(teacherId: string, classroomId: string) {
  await assertTeachesClassroom(teacherId, classroomId);
  const now = new Date();
  const [challenges, members] = await Promise.all([
    prisma.challenge.findMany({
      where: { classroomId },
      orderBy: { startsAt: "desc" },
      include: { completions: { select: { learnerId: true } } },
    }),
    prisma.classroomMember.findMany({
      where: { classroomId, memberType: "LEARNER" },
      select: { userId: true },
    }),
  ]);
  const memberIds = members.map((member) => member.userId);
  const [feedbackAllowed, progressAllowed, resultsAllowed] = await Promise.all([
    requireLearnersPurpose(memberIds, "teacher_feedback"),
    requireLearnersPurpose(memberIds, "learning_progress"),
    requireLearnersPurpose(memberIds, "assessment_results"),
  ]);
  const allowedLearners = new Set(
    [...feedbackAllowed].filter((learnerId) => progressAllowed.has(learnerId) && resultsAllowed.has(learnerId)),
  );
  const learnerCount = allowedLearners.size;
  return {
    challenges: challenges.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      criteria: c.criteria,
      rewardXp: c.rewardXp,
      startsAt: c.startsAt,
      endsAt: c.endsAt,
      state: challengeState(now, c.startsAt, c.endsAt),
      completedCount: c.completions.filter((completion) => allowedLearners.has(completion.learnerId)).length,
      learnerCount,
    })),
  };
}

/** One challenge, with each learner in the class and how far they got. Teachers already see these learners' reports. */
export async function challengeResults(teacherId: string, challengeId: string) {
  const challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
  if (!challenge) throw notFound("Challenge");
  await assertTeachesClassroom(teacherId, challenge.classroomId);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const [members, completions] = await Promise.all([
      tx.classroomMember.findMany({
        where: { classroomId: challenge.classroomId, memberType: "LEARNER" },
        select: { user: { select: { id: true, displayName: true } } },
      }),
      tx.challengeCompletion.findMany({ where: { challengeId } }),
    ]);
    const memberIds = members.map((member) => member.user.id);
    const [feedbackAllowed, progressAllowed, resultsAllowed] = await Promise.all([
      requireLearnersPurpose(memberIds, "teacher_feedback"),
      requireLearnersPurpose(memberIds, "learning_progress"),
      requireLearnersPurpose(memberIds, "assessment_results"),
    ]);
    const upto = windowEnd(now, challenge.endsAt);
    const reportableIds = memberIds.filter(
      (learnerId) => feedbackAllowed.has(learnerId) && progressAllowed.has(learnerId) && resultsAllowed.has(learnerId),
    );
    const statsByLearner = await learnerStatsBetweenMany(tx, reportableIds, challenge.startsAt, upto);
    const done = new Map(completions.map((c) => [c.learnerId, c.completedAt]));
    const learners = [];
    for (const m of members) {
      if (!feedbackAllowed.has(m.user.id) || !progressAllowed.has(m.user.id) || !resultsAllowed.has(m.user.id))
        continue;
      const stats = statsByLearner.get(m.user.id)!;
      const progress = challengeProgress(challenge.criteria, stats);
      learners.push({
        learnerId: m.user.id,
        displayName: m.user.displayName,
        completed: done.has(m.user.id),
        completedAt: done.get(m.user.id) ?? null,
        progress: progress && { current: progress.current, target: progress.target, percent: progress.percent },
      });
    }
    learners.sort((a, b) => a.displayName.localeCompare(b.displayName));
    return {
      challenge: {
        id: challenge.id,
        title: challenge.title,
        description: challenge.description,
        startsAt: challenge.startsAt,
        endsAt: challenge.endsAt,
        state: challengeState(now, challenge.startsAt, challenge.endsAt),
      },
      learners,
    };
  });
}

/**
 * Works out every challenge this learner can see, on the server. Completes a challenge once while it
 * is running and pays its XP once. Safe to call repeatedly and from parallel requests.
 */
export async function syncChallenges(tx: Tx, learnerId: string, now = new Date()) {
  const rooms = await tx.classroomMember.findMany({
    where: { userId: learnerId, memberType: "LEARNER" },
    select: { classroomId: true },
  });
  if (!rooms.length) return { challenges: [], newlyCompleted: [] as string[] };
  const challenges = await tx.challenge.findMany({
    where: { classroomId: { in: rooms.map((r) => r.classroomId) }, startsAt: { lte: now } },
    orderBy: { endsAt: "desc" },
    take: 50,
    include: { completions: { where: { learnerId } } },
  });

  const out = [];
  const newlyCompleted: string[] = [];
  for (const c of challenges) {
    const stats = await learnerStatsBetween(tx, learnerId, c.startsAt, windowEnd(now, c.endsAt));
    const progress = challengeProgress(c.criteria, stats);
    if (!progress) continue; // unreadable rule: hide it rather than guess
    let completedAt: Date | null = c.completions[0]?.completedAt ?? null;
    if (!completedAt && canComplete(progress, now, c.startsAt, c.endsAt)) {
      // The (challenge, learner) primary key makes completion happen once even if two requests race.
      const added = await tx.challengeCompletion.createMany({
        data: [{ challengeId: c.id, learnerId, completedAt: now }],
        skipDuplicates: true,
      });
      completedAt = now;
      if (added.count) {
        newlyCompleted.push(c.title);
        if (c.rewardXp > 0) {
          await tx.xpTransaction.createMany({
            data: [{ learnerId, sourceType: "CHALLENGE", sourceId: c.id, points: c.rewardXp }],
            skipDuplicates: true,
          });
        }
      }
    }
    out.push({
      id: c.id,
      title: c.title,
      description: c.description,
      startsAt: c.startsAt,
      endsAt: c.endsAt,
      state: challengeState(now, c.startsAt, c.endsAt),
      completed: Boolean(completedAt),
      completedAt,
      progress: { current: progress.current, target: progress.target, percent: progress.percent },
      rewardXp: c.rewardXp,
    });
  }
  return { challenges: out, newlyCompleted };
}

export async function listLearnerChallenges(learnerId: string) {
  await requireLearnerPurpose(learnerId, "learning_progress");
  return prisma.$transaction((tx) => syncChallenges(tx, learnerId));
}
