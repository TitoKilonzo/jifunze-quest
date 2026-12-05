import { prisma } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";
import { learnerGradeLevels } from "../schools/schools.service";
import { learnerConsentPurposes, type ConsentPurpose } from "../schools/consent-policy";
import { signedMediaUrl } from "../media/media.service";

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

export async function mediaView(asset: {
  mediaType: "IMAGE" | "AUDIO";
  contentType: string;
  altText: string | null;
  transcript: string | null;
  objectKey: string;
  status: string;
}) {
  const url = await signedMediaUrl(asset);
  if (asset.mediaType === "IMAGE") {
    if (!asset.altText) throw new AppError(500, "INVALID_MEDIA_METADATA", "Image media is missing alt text");
    return { mediaType: asset.mediaType, contentType: asset.contentType, altText: asset.altText, url };
  }
  if (!asset.transcript) throw new AppError(500, "INVALID_MEDIA_METADATA", "Audio media is missing a transcript");
  return { mediaType: asset.mediaType, contentType: asset.contentType, transcript: asset.transcript, url };
}

export async function getLessonForLearner(
  lessonId: string,
  learnerId: string,
  consent?: Record<ConsentPurpose, boolean>,
) {
  const purposes = consent ?? (await learnerConsentPurposes(learnerId));
  // Explicit `select`: answerKey is never read on this path.
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, ...(await visibleLessonFilter(learnerId)) },
    select: {
      id: true,
      title: true,
      content: true,
      outcome: { select: { code: true, description: true } },
      ...(purposes.learning_progress ? { progress: { where: { learnerId }, select: { completionStatus: true } } } : {}),
      activities: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          title: true,
          activityType: true,
          passMark: true,
          maxAttempts: true,
          xpReward: true,
          ...(purposes.assessment_results
            ? {
                attempts: {
                  where: { learnerId },
                  orderBy: { attemptNumber: "asc" },
                  select: { id: true, status: true, result: { select: { score: true, passed: true } } },
                },
              }
            : {}),
          questions: {
            orderBy: { position: "asc" },
            select: {
              id: true,
              questionType: true,
              content: true,
              options: { orderBy: { position: "asc" }, select: { key: true, side: true, content: true } },
              mediaAsset: {
                select: {
                  mediaType: true,
                  contentType: true,
                  altText: true,
                  transcript: true,
                  objectKey: true,
                  status: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!lesson) throw notFound("Lesson");
  const activityIds = lesson.activities.map((a) => a.id);
  const grants =
    purposes.teacher_feedback && activityIds.length
      ? await prisma.retakeGrant.findMany({
          where: { learnerId, activityId: { in: activityIds } },
          select: { activityId: true, extraTries: true },
        })
      : [];
  const extraByActivity = new Map<string, number>();
  for (const g of grants) {
    extraByActivity.set(g.activityId, (extraByActivity.get(g.activityId) ?? 0) + g.extraTries);
  }
  return {
    ...lesson,
    assessmentAvailable: purposes.assessment_results,
    activities: await Promise.all(
      lesson.activities.map(async (activity) => ({
        ...activity,
        attempts: activity.attempts ?? [],
        maxAttempts: activity.maxAttempts + (extraByActivity.get(activity.id) ?? 0),
        questions: await Promise.all(
          activity.questions.map(async (question) => {
            const { mediaAsset, ...safeQuestion } = question;
            return {
              ...safeQuestion,
              options: shuffle(question.options),
              media: mediaAsset ? await mediaView(mediaAsset) : null,
            };
          }),
        ),
      })),
    ),
  };
}

/** Opening a lesson marks it in progress; callers must verify learning_progress consent. */
export const markLessonStarted = (learnerId: string, lessonId: string) =>
  prisma.lessonProgress.createMany({
    data: [{ learnerId, lessonId, completionStatus: "IN_PROGRESS" }],
    skipDuplicates: true,
  });
