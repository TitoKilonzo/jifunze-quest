import { Prisma } from "@prisma/client";
import type { RetakeGrantInput, SubmittedResponse } from "@jq/validation";
import type { AttemptResultView, LearnerRetakeSummary, SubmitResult } from "@jq/shared-types";
import { prisma, type Tx } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";
import { visibleLessonFilter } from "../learning/learning.service";
import { recordAssessmentProgress } from "../progress/progress.service";
import { awardEarnedBadges, rewardPassedActivity, syncQuests } from "../gamification/gamification.service";
import { syncChallenges } from "../gamification/challenges.service";
import { createUserNotification } from "../notifications/notifications.service";
import { learnerConsentPurposes, requireLearnerPurpose } from "../schools/consent-policy";
import { scoreActivity, type Answer } from "./scoring";

async function grantedExtraTries(tx: Pick<Tx, "retakeGrant">, learnerId: string, activityId: string) {
  const agg = await tx.retakeGrant.aggregate({
    where: { learnerId, activityId },
    _sum: { extraTries: true },
  });
  return agg._sum.extraTries ?? 0;
}

/** Returns the open attempt if there is one; otherwise creates the next one. */
export async function startAttempt(activityId: string, learnerId: string) {
  await requireLearnerPurpose(learnerId, "assessment_results");
  const activity = await prisma.activity.findFirst({
    where: { id: activityId, lesson: await visibleLessonFilter(learnerId) },
  });
  if (!activity) throw notFound("Activity");

  return prisma.$transaction(async (tx) => {
    await lockLearner(tx, learnerId);
    const [attempts, extraTries] = await Promise.all([
      tx.assessmentAttempt.findMany({ where: { activityId, learnerId } }),
      grantedExtraTries(tx, learnerId, activityId),
    ]);
    const open = attempts.find((a) => a.status === "CREATED" || a.status === "IN_PROGRESS");
    if (open) return { id: open.id, attemptNumber: open.attemptNumber, status: open.status };
    if (attempts.length >= activity.maxAttempts + extraTries) {
      throw new AppError(409, "NO_ATTEMPTS_LEFT", "You have used all your tries for this activity");
    }
    const created = await tx.assessmentAttempt.create({
      data: { activityId, learnerId, attemptNumber: attempts.length + 1, status: "IN_PROGRESS" },
    });
    return { id: created.id, attemptNumber: created.attemptNumber, status: created.status };
  });
}

/** Serialises one learner's writes until the transaction ends. */
const lockLearner = (tx: Tx, learnerId: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${learnerId}))`;

export async function submitAttempt(
  attemptId: string,
  learnerId: string,
  responses: SubmittedResponse[],
): Promise<SubmitResult> {
  const consent = await learnerConsentPurposes(learnerId);
  if (!consent.assessment_results) {
    throw new AppError(403, "CONSENT_REQUIRED", "Guardian consent is required for this feature.");
  }
  // Grading, progress, mastery and rewards commit together or not at all.
  return prisma.$transaction(async (tx) => {
    await lockLearner(tx, learnerId);
    // Filtering by learnerId means another learner's attempt looks like "not found".
    const attempt = await tx.assessmentAttempt.findFirst({
      where: { id: attemptId, learnerId },
      include: {
        result: true,
        responses: true,
        activity: { include: { lesson: true, questions: { include: { options: true } } } },
      },
    });
    if (!attempt) throw notFound("Attempt");

    // Duplicate submit: return the stored result. Nothing is re-graded.
    if (attempt.status === "GRADED" && attempt.result) {
      return {
        score: attempt.result.score,
        passed: attempt.result.passed,
        feedback: attempt.result.feedback,
        questions: attempt.responses.map((r) => ({ questionId: r.questionId, correct: r.isCorrect })),
        xpAwarded: 0,
        newBadges: [], // nothing new is awarded on a replay
        newQuests: [],
        newChallenges: [],
        duplicate: true,
      };
    }
    if (attempt.status !== "IN_PROGRESS") throw new AppError(409, "BAD_STATE", "This attempt cannot be submitted");

    const answers = new Map<string, Answer>(responses.map((r) => [r.questionId, r.answer]));
    if (answers.size !== responses.length)
      throw new AppError(400, "INVALID_RESPONSE", "Duplicate question in submission");
    const { score, perQuestion } = scoreActivity(attempt.activity.questions, answers);
    const passed = score >= attempt.activity.passMark;
    const feedback = passed
      ? "Well done! You passed this activity."
      : "Good try. Read the lesson again, then have another go.";

    await tx.learnerResponse.createMany({
      data: perQuestion.map((p) => ({
        attemptId,
        questionId: p.questionId,
        isCorrect: p.fraction === 1,
        response: answers.get(p.questionId) as Prisma.InputJsonValue,
      })),
    });
    await tx.assessmentResult.create({ data: { attemptId, score, passed, feedback } });
    await tx.assessmentAttempt.update({
      where: { id: attemptId },
      data: { status: "GRADED", submittedAt: new Date() },
    });

    if (consent.learning_progress) {
      await recordAssessmentProgress(tx, {
        learnerId,
        activityId: attempt.activityId,
        stableKey: attempt.activity.stableKey,
        lessonId: attempt.activity.lessonId,
        outcomeId: attempt.activity.lesson.outcomeId,
        score,
        passed,
      });
    }
    const rewards =
      passed && consent.learning_progress
        ? await rewardPassedActivity(tx, {
            learnerId,
            activityId: attempt.activityId,
            stableKey: attempt.activity.stableKey,
            points: attempt.activity.xpReward,
          })
        : { xpAwarded: 0, newBadges: [] as string[] };
    // JQ-505: quests are re-checked on the server after every graded attempt.
    const newQuests = passed && consent.learning_progress ? (await syncQuests(tx, learnerId)).newlyCompleted : [];
    // JQ-506: finishing a quest can earn a "quests completed" badge, so check badges again.
    const questBadges = passed && consent.learning_progress ? await awardEarnedBadges(tx, learnerId) : [];
    // JQ-508: a passed activity may finish a classroom challenge.
    const newChallenges =
      passed && consent.learning_progress ? (await syncChallenges(tx, learnerId)).newlyCompleted : [];

    await createUserNotification(
      tx,
      learnerId,
      passed ? `Passed: ${attempt.activity.title}` : `Quiz graded: ${attempt.activity.title}`,
      `You scored ${score}% on "${attempt.activity.title}".`,
      { type: "RESULT_READY", source: "system" },
    );

    return {
      score,
      passed,
      feedback,
      questions: perQuestion.map((p) => ({ questionId: p.questionId, correct: p.fraction === 1 })),
      ...rewards,
      newBadges: [...rewards.newBadges, ...questBadges],
      newQuests,
      newChallenges,
      duplicate: false,
    };
  });
}

/** K-01: lets a learner review their graded attempt answers without ever exposing answer keys. */
export async function getAttemptResult(attemptId: string, learnerId: string): Promise<AttemptResultView> {
  await requireLearnerPurpose(learnerId, "assessment_results");
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: { id: attemptId, learnerId },
    select: {
      id: true,
      attemptNumber: true,
      status: true,
      submittedAt: true,
      activity: { select: { id: true, title: true } },
      result: { select: { score: true, passed: true, feedback: true } },
      responses: {
        select: {
          questionId: true,
          response: true,
          isCorrect: true,
          question: {
            select: {
              content: true,
              questionType: true,
              position: true,
              options: {
                orderBy: { position: "asc" },
                select: { key: true, side: true, content: true },
              },
            },
          },
        },
      },
    },
  });
  if (!attempt || attempt.status !== "GRADED" || !attempt.result || !attempt.submittedAt) {
    throw notFound("Graded attempt");
  }

  const sortedResponses = [...attempt.responses].sort((a, b) => a.question.position - b.question.position);

  return {
    attemptId: attempt.id,
    attemptNumber: attempt.attemptNumber,
    activityId: attempt.activity.id,
    activityTitle: attempt.activity.title,
    score: attempt.result.score,
    passed: attempt.result.passed,
    feedback: attempt.result.feedback,
    submittedAt: attempt.submittedAt.toISOString(),
    questions: sortedResponses.map((r) => ({
      questionId: r.questionId,
      content: r.question.content,
      questionType: r.question.questionType,
      options: r.question.options,
      response: r.response,
      isCorrect: r.isCorrect,
    })),
  };
}

/** JQ-409: teacher view of a learner's attempts and granted extra tries per activity. */
export async function getLearnerRetakeSummary(learnerId: string): Promise<LearnerRetakeSummary[]> {
  await requireLearnerPurpose(learnerId, "teacher_feedback");
  await requireLearnerPurpose(learnerId, "assessment_results");
  const attempts = await prisma.assessmentAttempt.findMany({
    where: { learnerId },
    select: {
      activityId: true,
      result: { select: { passed: true } },
      activity: {
        select: {
          id: true,
          title: true,
          maxAttempts: true,
          lesson: { select: { title: true } },
        },
      },
    },
  });
  const grants = await prisma.retakeGrant.findMany({
    where: { learnerId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      activityId: true,
      extraTries: true,
      reason: true,
      createdAt: true,
      grantedBy: { select: { displayName: true } },
      activity: {
        select: {
          id: true,
          title: true,
          maxAttempts: true,
          lesson: { select: { title: true } },
        },
      },
    },
  });

  const byActivity = new Map<string, LearnerRetakeSummary>();
  for (const a of attempts) {
    let entry = byActivity.get(a.activityId);
    if (!entry) {
      entry = {
        activityId: a.activity.id,
        activityTitle: a.activity.title,
        lessonTitle: a.activity.lesson.title,
        attemptsUsed: 0,
        baseMaxAttempts: a.activity.maxAttempts,
        extraTries: 0,
        effectiveMaxAttempts: a.activity.maxAttempts,
        passed: false,
        grants: [],
      };
      byActivity.set(a.activityId, entry);
    }
    entry.attemptsUsed += 1;
    if (a.result?.passed) entry.passed = true;
  }
  for (const g of grants) {
    let entry = byActivity.get(g.activityId);
    if (!entry) {
      entry = {
        activityId: g.activity.id,
        activityTitle: g.activity.title,
        lessonTitle: g.activity.lesson.title,
        attemptsUsed: 0,
        baseMaxAttempts: g.activity.maxAttempts,
        extraTries: 0,
        effectiveMaxAttempts: g.activity.maxAttempts,
        passed: false,
        grants: [],
      };
      byActivity.set(g.activityId, entry);
    }
    entry.extraTries += g.extraTries;
    entry.effectiveMaxAttempts = entry.baseMaxAttempts + entry.extraTries;
    entry.grants.push({
      id: g.id,
      extraTries: g.extraTries,
      reason: g.reason,
      createdAt: g.createdAt.toISOString(),
      grantedByName: g.grantedBy.displayName,
    });
  }
  return [...byActivity.values()];
}

/** JQ-409: teacher grants additional tries to an assigned learner without deleting history. */
export async function grantExtraTries(teacherId: string, learnerId: string, input: RetakeGrantInput) {
  await requireLearnerPurpose(learnerId, "teacher_feedback");
  await requireLearnerPurpose(learnerId, "assessment_results");
  return prisma.$transaction(async (tx) => {
    const activity = await tx.activity.findUnique({
      where: { id: input.activityId },
      select: { id: true, title: true },
    });
    if (!activity) throw notFound("Activity");

    const grant = await tx.retakeGrant.create({
      data: {
        learnerId,
        activityId: input.activityId,
        grantedById: teacherId,
        extraTries: input.extraTries,
        reason: input.reason,
      },
    });
    await createUserNotification(
      tx,
      learnerId,
      "Extra activity tries granted",
      `Your teacher granted ${input.extraTries} extra ${input.extraTries === 1 ? "try" : "tries"} for "${activity.title}".`,
      { type: "RESULT_READY", source: "teacher" },
    );
    await tx.auditLog.create({
      data: {
        actorId: teacherId,
        action: "RETAKE_GRANTED",
        target: `${learnerId}:${input.activityId}:${grant.id}`,
      },
    });
    return grant;
  });
}
