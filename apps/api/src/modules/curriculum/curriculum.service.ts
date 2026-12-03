import { randomBytes } from "node:crypto";
import type { CurriculumImport, LessonReviewInput } from "@jq/validation";
import type { PublicOutline } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";
import { unapprovedLessonCount } from "./lesson-approval";

const opaqueKey = () => randomBytes(6).toString("base64url");

const slugPart = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);

/** Deterministic cross-version activity key when authors do not specify an explicit stableKey (JQ-211). */
export function buildStableActivityKey(parts: {
  gradeLevel: number;
  areaName: string;
  strandCode: string;
  subStrandCode: string;
  outcomeCode: string;
  lessonTitle: string;
  activityTitle: string;
}) {
  return [
    `g${parts.gradeLevel}`,
    slugPart(parts.areaName),
    slugPart(parts.strandCode),
    slugPart(parts.subStrandCode),
    slugPart(parts.outcomeCode),
    slugPart(parts.lessonTitle),
    slugPart(parts.activityTitle),
  ]
    .filter(Boolean)
    .join(":")
    .slice(0, 160);
}

/**
 * Replace author-chosen option keys with random ones, so a key such as
 * p1/t1 can never hint at the correct answer.
 */
function anonymise(q: CurriculumImportQuestion) {
  const map = new Map(q.options.map((o) => [o.key, opaqueKey()]));
  const answerKey =
    q.type === "MATCHING"
      ? { pairs: Object.fromEntries(Object.entries(q.answer.pairs).map(([p, t]) => [map.get(p)!, map.get(t)!])) }
      : q.type === "ORDERING"
        ? { order: q.answer.order.map((key) => map.get(key)!) }
        : { correct: map.get(q.answer.correct)! };
  const options = q.options.map((o, position) => ({
    key: map.get(o.key)!,
    content: o.content,
    side: "side" in o ? o.side : null,
    position,
  }));
  return { answerKey, options };
}
type CurriculumImportQuestion =
  CurriculumImport["grades"][number]["learningAreas"][number]["strands"][number]["subStrands"][number]["outcomes"][number]["lessons"][number]["activities"][number]["questions"][number];

/** An import always creates a NEW draft version. Existing versions are never edited. */
export async function importCurriculum(data: CurriculumImport, actorId: string) {
  const exists = await prisma.curriculumVersion.findUnique({
    where: { name_version: { name: data.name, version: data.version } },
  });
  if (exists) throw new AppError(409, "VERSION_EXISTS", "That version already exists. Use a new version number.");
  const mediaQuestions = data.grades.flatMap((grade) =>
    grade.learningAreas.flatMap((area) =>
      area.strands.flatMap((strand) =>
        strand.subStrands.flatMap((subStrand) =>
          subStrand.outcomes.flatMap((outcome) =>
            outcome.lessons.flatMap((lesson) =>
              lesson.activities.flatMap((activity) =>
                activity.questions.filter((question) => question.type === "IMAGE" || question.type === "AUDIO"),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  if (mediaQuestions.length) {
    const assets = await prisma.mediaAsset.findMany({
      where: { id: { in: mediaQuestions.map((question) => question.mediaAssetId) } },
      select: { id: true, mediaType: true, status: true },
    });
    const assetsById = new Map(assets.map((asset) => [asset.id, asset]));
    for (const question of mediaQuestions) {
      const asset = assetsById.get(question.mediaAssetId);
      if (!asset || asset.status !== "READY" || asset.mediaType !== question.type) {
        throw new AppError(400, "INVALID_MEDIA_ASSET", "Each image/audio question needs a matching ready media upload");
      }
    }
  }

  // One nested create = one transaction: all of it is saved, or none of it.
  const version = await prisma.curriculumVersion.create({
    data: {
      name: data.name,
      version: data.version,
      sourceNote: data.sourceNote,
      grades: {
        create: data.grades.map((g) => ({
          level: g.level,
          learningAreas: {
            create: g.learningAreas.map((a) => ({
              name: a.name,
              strands: {
                create: a.strands.map((s) => ({
                  code: s.code,
                  title: s.title,
                  subStrands: {
                    create: s.subStrands.map((ss) => ({
                      code: ss.code,
                      title: ss.title,
                      outcomes: {
                        create: ss.outcomes.map((o) => ({
                          code: o.code,
                          description: o.description,
                          lessons: {
                            create: o.lessons.map((l) => ({
                              title: l.title,
                              content: l.content,
                              activities: {
                                create: l.activities.map((act) => ({
                                  stableKey:
                                    act.stableKey ??
                                    buildStableActivityKey({
                                      gradeLevel: g.level,
                                      areaName: a.name,
                                      strandCode: s.code,
                                      subStrandCode: ss.code,
                                      outcomeCode: o.code,
                                      lessonTitle: l.title,
                                      activityTitle: act.title,
                                    }),
                                  title: act.title,
                                  activityType: act.type,
                                  passMark: act.passMark,
                                  maxAttempts: act.maxAttempts,
                                  xpReward: act.xpReward,
                                  questions: {
                                    create: act.questions.map((q, position) => {
                                      const { answerKey, options } = anonymise(q);
                                      return {
                                        questionType: q.type,
                                        content: q.content,
                                        position,
                                        answerKey,
                                        mediaAsset:
                                          "mediaAssetId" in q ? { connect: { id: q.mediaAssetId } } : undefined,
                                        options: { create: options },
                                      };
                                    }),
                                  },
                                })),
                              },
                            })),
                          },
                        })),
                      },
                    })),
                  },
                })),
              },
            })),
          },
        })),
      },
    },
  });
  await prisma.auditLog.create({ data: { actorId, action: "CURRICULUM_IMPORT", target: version.id } });
  return version;
}

/** Publish a draft. The previously published version is archived, not deleted. */
export async function publishVersion(id: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    // Serialise publishing so two versions can never both be live.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('curriculum-publish'))`;
    const v = await tx.curriculumVersion.findUnique({ where: { id } });
    if (!v) throw notFound("Curriculum version");
    if (v.status !== "DRAFT") throw new AppError(409, "NOT_DRAFT", "Only a draft version can be published");
    const lessons = await tx.lesson.findMany({
      where: { outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: id } } } } } },
      select: { reviews: { orderBy: { createdAt: "desc" }, take: 1, select: { decision: true } } },
    });
    if (unapprovedLessonCount(lessons.map((lesson) => ({ latestDecision: lesson.reviews[0]?.decision ?? null }))) > 0) {
      throw new AppError(409, "LESSONS_NOT_APPROVED", "Every lesson must be approved before publishing");
    }
    await tx.curriculumVersion.updateMany({ where: { status: "PUBLISHED" }, data: { status: "ARCHIVED" } });
    await tx.lesson.updateMany({
      where: { outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: id } } } } } },
      data: { status: "PUBLISHED" },
    });
    const published = await tx.curriculumVersion.update({
      where: { id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    });
    await tx.auditLog.create({ data: { actorId, action: "CURRICULUM_PUBLISH", target: id } });
    return published;
  });
}

export const listVersions = () =>
  prisma.curriculumVersion.findMany({ orderBy: [{ name: "asc" }, { version: "desc" }] });

export async function listDraftLessons(versionId?: string) {
  const lessons = await prisma.lesson.findMany({
    where: {
      status: "DRAFT",
      outcome: {
        subStrand: {
          strand: {
            learningArea: {
              grade: {
                curriculumVersion: {
                  status: "DRAFT",
                  ...(versionId ? { id: versionId } : {}),
                },
              },
            },
          },
        },
      },
    },
    orderBy: [{ title: "asc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      content: true,
      outcome: {
        select: {
          code: true,
          description: true,
          subStrand: {
            select: {
              title: true,
              strand: {
                select: {
                  title: true,
                  learningArea: {
                    select: {
                      name: true,
                      grade: {
                        select: {
                          level: true,
                          curriculumVersion: { select: { name: true, version: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      activities: { select: { id: true } },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          decision: true,
          notes: true,
          createdAt: true,
          reviewer: { select: { displayName: true } },
        },
      },
    },
  });

  return lessons.map((lesson) => {
    const { outcome } = lesson;
    const { subStrand } = outcome;
    const { strand } = subStrand;
    const { learningArea } = strand;
    const latestReview = lesson.reviews[0];
    return {
      id: lesson.id,
      title: lesson.title,
      content: lesson.content,
      version: learningArea.grade.curriculumVersion,
      gradeLevel: learningArea.grade.level,
      learningArea: learningArea.name,
      strand: strand.title,
      subStrand: subStrand.title,
      outcome: { code: outcome.code, description: outcome.description },
      activityCount: lesson.activities.length,
      latestReview: latestReview
        ? {
            decision: latestReview.decision,
            notes: latestReview.notes,
            createdAt: latestReview.createdAt.toISOString(),
            reviewer: latestReview.reviewer,
          }
        : null,
    };
  });
}

export async function reviewLesson(id: string, reviewerId: string, input: LessonReviewInput) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('curriculum-publish'))`;
    const lesson = await tx.lesson.findUnique({
      where: { id },
      select: {
        status: true,
        outcome: {
          select: {
            subStrand: {
              select: {
                strand: {
                  select: {
                    learningArea: {
                      select: {
                        grade: { select: { curriculumVersion: { select: { status: true } } } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!lesson) throw notFound("Lesson");
    if (
      lesson.status !== "DRAFT" ||
      lesson.outcome.subStrand.strand.learningArea.grade.curriculumVersion.status !== "DRAFT"
    ) {
      throw new AppError(409, "LESSON_NOT_REVIEWABLE", "Only draft lessons can be reviewed");
    }

    const review = await tx.lessonReview.create({
      data: { lessonId: id, reviewerId, decision: input.decision, notes: input.notes },
      include: { reviewer: { select: { displayName: true } } },
    });
    await tx.auditLog.create({ data: { actorId: reviewerId, action: "CURRICULUM_LESSON_REVIEW", target: id } });
    return review;
  });
}

/** Published curriculum tree, limited to the given grade levels. */
export const publishedTree = (levels: number[]) =>
  prisma.grade.findMany({
    where: { level: { in: levels }, curriculumVersion: { status: "PUBLISHED" } },
    orderBy: { level: "asc" },
    select: {
      level: true,
      curriculumVersion: { select: { name: true, version: true, sourceNote: true } },
      learningAreas: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          strands: {
            orderBy: { code: "asc" },
            select: {
              id: true,
              title: true,
              subStrands: {
                orderBy: { code: "asc" },
                select: {
                  id: true,
                  title: true,
                  outcomes: {
                    orderBy: { code: "asc" },
                    select: {
                      id: true,
                      code: true,
                      description: true,
                      lessons: { where: { status: "PUBLISHED" }, select: { id: true, title: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

/**
 * For visitors who are NOT signed in: names of published grades, subjects and topics only.
 * Never add lesson content, activities or questions to this query.
 */
export async function publicOutline(): Promise<PublicOutline> {
  const grades = await prisma.grade.findMany({
    where: { curriculumVersion: { status: "PUBLISHED" } },
    orderBy: { level: "asc" },
    select: {
      level: true,
      curriculumVersion: { select: { sourceNote: true } },
      learningAreas: {
        orderBy: { name: "asc" },
        select: {
          name: true,
          strands: {
            orderBy: { code: "asc" },
            select: { title: true, subStrands: { orderBy: { code: "asc" }, select: { title: true } } },
          },
        },
      },
    },
  });
  return {
    sourceNote: grades[0]?.curriculumVersion.sourceNote ?? null,
    grades: grades.map((g) => ({
      level: g.level,
      learningAreas: g.learningAreas.map((a) => ({
        name: a.name,
        topics: a.strands.flatMap((s) => s.subStrands.map((ss) => `${s.title} › ${ss.title}`)),
      })),
    })),
  };
}
