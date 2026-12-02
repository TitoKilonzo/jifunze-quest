import { Prisma } from "@prisma/client";
import type { SubmittedResponse } from "@jq/validation";
import type { SubmitResult } from "@jq/shared-types";
import { prisma, type Tx } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";
import { visibleLessonFilter } from "../learning/learning.service";
import { recordAssessmentProgress } from "../progress/progress.service";
import { awardEarnedBadges, rewardPassedActivity, syncQuests } from "../gamification/gamification.service";
import { syncChallenges } from "../gamification/challenges.service";
import { scoreActivity, type Answer } from "./scoring";

/** Returns the open attempt if there is one; otherwise creates the next one. */
export async function startAttempt(activityId: string, learnerId: string) {
  const activity = await prisma.activity.findFirst({
    where: { id: activityId, lesson: await visibleLessonFilter(learnerId) },
  });
  if (!activity) throw notFound("Activity");

  return prisma.$transaction(async (tx) => {
    await lockLearner(tx, learnerId);
    const attempts = await tx.assessmentAttempt.findMany({ where: { activityId, learnerId } });
    const open = attempts.find((a) => a.status === "CREATED" || a.status === "IN_PROGRESS");
    if (open) return { id: open.id, attemptNumber: open.attemptNumber, status: open.status };
    if (attempts.length >= activity.maxAttempts) {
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

    await recordAssessmentProgress(tx, {
      learnerId,
      activityId: attempt.activityId,
      lessonId: attempt.activity.lessonId,
      outcomeId: attempt.activity.lesson.outcomeId,
      score,
      passed,
    });
    const rewards = passed
      ? await rewardPassedActivity(tx, {
          learnerId,
          activityId: attempt.activityId,
          points: attempt.activity.xpReward,
        })
      : { xpAwarded: 0, newBadges: [] as string[] };
    // JQ-505: quests are re-checked on the server after every graded attempt.
    const newQuests = passed ? (await syncQuests(tx, learnerId)).newlyCompleted : [];
    // JQ-506: finishing a quest can earn a "quests completed" badge, so check badges again.
    const questBadges = passed ? await awardEarnedBadges(tx, learnerId) : [];
    // JQ-508: a passed activity may finish a classroom challenge.
    const newChallenges = passed ? (await syncChallenges(tx, learnerId)).newlyCompleted : [];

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
