import type { LearnerReport } from "@jq/shared-types";
import { prisma, type Tx } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";
import { gamificationSummary } from "../gamification/gamification.service";
import { calculateMastery } from "./mastery";
import { learnerConsentPurposes } from "../schools/consent-policy";

export async function recordAssessmentProgress(
  tx: Tx,
  i: {
    learnerId: string;
    activityId: string;
    stableKey?: string | null;
    lessonId: string;
    outcomeId: string;
    score: number;
    passed: boolean;
  },
) {
  // Evidence = the FIRST graded attempt per stable activity across versions (JQ-211), so retries or re-publishes do not inflate mastery.
  const sourceId = i.stableKey ?? i.activityId;
  const candidates = i.stableKey && i.stableKey !== i.activityId ? [i.stableKey, i.activityId] : [i.activityId];
  const existing = await tx.masteryEvidence.findFirst({
    where: { learnerId: i.learnerId, sourceType: "ACTIVITY", sourceId: { in: candidates } },
    select: { id: true },
  });
  if (!existing) {
    await tx.masteryEvidence.createMany({
      data: [
        {
          learnerId: i.learnerId,
          outcomeId: i.outcomeId,
          sourceType: "ACTIVITY",
          sourceId,
          score: i.score,
        },
      ],
      skipDuplicates: true,
    });
  }
  await refreshMastery(tx, i.learnerId, i.outcomeId);
  // A lesson is complete once every activity in it has been passed.
  const remaining = await tx.activity.count({
    where: {
      lessonId: i.lessonId,
      attempts: { none: { learnerId: i.learnerId, result: { is: { passed: true } } } },
    },
  });
  const completionStatus = remaining === 0 ? "COMPLETED" : "IN_PROGRESS";
  await tx.lessonProgress.upsert({
    where: { learnerId_lessonId: { learnerId: i.learnerId, lessonId: i.lessonId } },
    create: { learnerId: i.learnerId, lessonId: i.lessonId, completionStatus },
    update: completionStatus === "COMPLETED" ? { completionStatus } : {},
  });
}

async function refreshMastery(tx: Tx, learnerId: string, outcomeId: string) {
  const evidence = await tx.masteryEvidence.findMany({ where: { learnerId, outcomeId } });
  const value = { masteryLevel: calculateMastery(evidence.map((e) => e.score)), evidenceCount: evidence.length };
  await tx.learnerMastery.upsert({
    where: { learnerId_outcomeId: { learnerId, outcomeId } },
    create: { learnerId, outcomeId, ...value },
    update: value,
  });
}

export async function recordPracticalEvidenceProgress(
  tx: Tx,
  i: { learnerId: string; outcomeId: string; sourceId: string; score: number },
) {
  await tx.masteryEvidence.create({
    data: {
      learnerId: i.learnerId,
      outcomeId: i.outcomeId,
      sourceType: "PRACTICAL",
      sourceId: i.sourceId,
      score: i.score,
    },
  });
  await refreshMastery(tx, i.learnerId, i.outcomeId);
}

/** Callers must authorise first (see schools.assertCanViewLearner). */
export async function getLearnerReport(learnerId: string): Promise<LearnerReport> {
  const learner = await prisma.user.findFirst({
    where: { id: learnerId, roles: { some: { role: { name: "LEARNER" } } } },
    select: { id: true, displayName: true },
  });
  if (!learner) throw notFound("Learner");
  const consent = await learnerConsentPurposes(learnerId);
  const [game, lessons, mastery, attempts] = await Promise.all([
    consent.learning_progress
      ? gamificationSummary(learnerId)
      : Promise.resolve({ totalXp: 0, level: null, nextLevel: null, badges: [] }),
    consent.learning_progress
      ? prisma.lessonProgress.findMany({
          where: { learnerId },
          orderBy: { updatedAt: "desc" },
          select: { completionStatus: true, lesson: { select: { id: true, title: true } } },
        })
      : Promise.resolve([]),
    consent.learning_progress
      ? prisma.learnerMastery.findMany({
          where: { learnerId },
          select: { masteryLevel: true, evidenceCount: true, outcome: { select: { code: true, description: true } } },
        })
      : Promise.resolve([]),
    consent.assessment_results
      ? prisma.assessmentAttempt.findMany({
          where: { learnerId, status: "GRADED" },
          orderBy: { submittedAt: "desc" },
          take: 50,
          select: {
            id: true,
            attemptNumber: true,
            submittedAt: true,
            activity: { select: { title: true } },
            result: { select: { score: true, passed: true } },
          },
        })
      : Promise.resolve([]),
  ]);
  return {
    learner,
    ...game,
    badges: game.badges.map((b) => ({ ...b, awardedAt: b.awardedAt.toISOString() })),
    lessons: lessons.map((l) => ({ id: l.lesson.id, title: l.lesson.title, status: l.completionStatus })),
    mastery: mastery.map((m) => ({
      code: m.outcome.code,
      description: m.outcome.description,
      level: m.masteryLevel,
      evidenceCount: m.evidenceCount,
    })),
    results: attempts.map((a) => ({
      attemptId: a.id,
      activity: a.activity.title,
      attemptNumber: a.attemptNumber,
      score: a.result!.score,
      passed: a.result!.passed,
      submittedAt: a.submittedAt!.toISOString(),
    })),
  };
}
