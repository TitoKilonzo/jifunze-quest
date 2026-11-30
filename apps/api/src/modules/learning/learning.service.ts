import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";
import { learnerGradeLevels } from "../schools/schools.service";

/** Prisma filter: published lessons in the learner's own grade. */
export async function visibleLessonFilter(learnerId: string) {
  const levels = await learnerGradeLevels(learnerId);
  return {
    status: "PUBLISHED" as const,
    outcome: {
      subStrand: {
        strand: {
          learningArea: {
            grade: {
              level: { in: levels },
              curriculumVersion: { status: "PUBLISHED" as const },
            },
          },
        },
      },
    },
  };
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export async function getLessonForLearner(lessonId: string, learnerId: string) {
  // Explicit `select`: answerKey is never read on this path.
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, ...(await visibleLessonFilter(learnerId)) },
    select: {
      id: true,
      title: true,
      content: true,
      outcome: { select: { code: true, description: true } },
      progress: { where: { learnerId }, select: { completionStatus: true } },
      activities: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          title: true,
          activityType: true,
          passMark: true,
          maxAttempts: true,
          xpReward: true,
          attempts: {
            where: { learnerId },
            orderBy: { attemptNumber: "asc" },
            select: { id: true, status: true, result: { select: { score: true, passed: true } } },
          },
          questions: {
            orderBy: { position: "asc" },
            select: {
              id: true,
              questionType: true,
              content: true,
              options: { orderBy: { position: "asc" }, select: { key: true, side: true, content: true } },
            },
          },
        },
      },
    },
  });
  if (!lesson) throw notFound("Lesson");
  return {
    ...lesson,
    activities: lesson.activities.map((a) => ({
      ...a,
      questions: a.questions.map((q) => ({ ...q, options: shuffle(q.options) })),
    })),
  };
}

/** Opening a lesson marks it in progress; it never downgrades COMPLETED. */
export const markLessonStarted = (learnerId: string, lessonId: string) =>
  prisma.lessonProgress.createMany({
    data: [{ learnerId, lessonId, completionStatus: "IN_PROGRESS" }],
    skipDuplicates: true,
  });
