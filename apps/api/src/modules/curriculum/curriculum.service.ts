import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { CurriculumImport, LessonReviewInput, ListPaginationQuery } from "@jq/validation";
import type { AdminLessonReviewItem, PaginationMeta, PublicOutline } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";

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
    const rejectedCount = await tx.lesson.count({
      where: {
        outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: id } } } } },
        reviewNote: { startsWith: "Rejected:" },
      },
    });
    if (rejectedCount > 0) {
      throw new AppError(
        409,
        "REJECTED_LESSONS_PRESENT",
        "Approve or update rejected lessons in Content Approval before publishing this version",
      );
    }
    // JQ-208: nothing reaches children until every lesson has an approval on record.
    const pendingCount = await tx.lesson.count({
      where: {
        outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: id } } } } },
        OR: [{ reviewNote: null }, { NOT: { reviewNote: { startsWith: "Approved" } } }],
      },
    });
    if (pendingCount > 0) {
      throw new AppError(409, "UNAPPROVED_LESSONS", "Approve every lesson in Content Approval before publishing");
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

/** B-04 / T-06: archive a curriculum version without deleting learner history. */
export async function archiveVersion(id: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const v = await tx.curriculumVersion.findUnique({ where: { id } });
    if (!v) throw notFound("Curriculum version");
    if (v.status === "ARCHIVED") {
      throw new AppError(409, "ALREADY_ARCHIVED", "This curriculum version is already archived");
    }
    await tx.lesson.updateMany({
      where: { outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: id } } } } } },
      data: { status: "ARCHIVED" },
    });
    const archived = await tx.curriculumVersion.update({
      where: { id },
      data: { status: "ARCHIVED" },
    });
    await tx.auditLog.create({ data: { actorId, action: "CURRICULUM_ARCHIVE", target: id } });
    return archived;
  });
}

/** B-04 / T-06: deep-clone an existing curriculum version into a new editable DRAFT version. */
export async function cloneVersionToDraft(
  sourceVersionId: string,
  input: { version: string; sourceNote?: string },
  actorId: string,
) {
  const source = await prisma.curriculumVersion.findUnique({
    where: { id: sourceVersionId },
    include: {
      grades: {
        include: {
          learningAreas: {
            include: {
              strands: {
                include: {
                  subStrands: {
                    include: {
                      outcomes: {
                        include: {
                          lessons: {
                            include: {
                              activities: {
                                include: {
                                  questions: { include: { options: { orderBy: { position: "asc" } } } },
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
            },
          },
        },
      },
    },
  });
  if (!source) throw notFound("Curriculum version");

  const duplicate = await prisma.curriculumVersion.findUnique({
    where: { name_version: { name: source.name, version: input.version } },
  });
  if (duplicate) {
    throw new AppError(409, "VERSION_EXISTS", "That version already exists. Choose a new version number.");
  }

  const cloned = await prisma.curriculumVersion.create({
    data: {
      name: source.name,
      version: input.version,
      sourceNote: input.sourceNote ?? source.sourceNote,
      status: "DRAFT",
      grades: {
        create: source.grades.map((g) => ({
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
                              status: "DRAFT",
                              activities: {
                                create: l.activities.map((act) => ({
                                  stableKey: act.stableKey,
                                  title: act.title,
                                  activityType: act.activityType,
                                  passMark: act.passMark,
                                  maxAttempts: act.maxAttempts,
                                  xpReward: act.xpReward,
                                  questions: {
                                    create: act.questions.map((q) => ({
                                      questionType: q.questionType,
                                      content: q.content,
                                      position: q.position,
                                      answerKey: q.answerKey as Prisma.InputJsonValue,
                                      mediaAsset: q.mediaAssetId ? { connect: { id: q.mediaAssetId } } : undefined,
                                      options: {
                                        create: q.options.map((opt) => ({
                                          key: opt.key,
                                          content: opt.content,
                                          side: opt.side,
                                          position: opt.position,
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
            })),
          },
        })),
      },
    },
  });
  await prisma.auditLog.create({ data: { actorId, action: "CURRICULUM_CLONE", target: `${sourceVersionId}->${cloned.id}` } });
  return cloned;
}

/** JQ-208 / N-01: list lessons across versions for per-lesson content approval. */
export async function listLessonsForReview(
  query: Partial<ListPaginationQuery> = {},
): Promise<{ lessons: AdminLessonReviewItem[]; pagination: PaginationMeta }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where: Prisma.LessonWhereInput = query.q
    ? {
        OR: [
          { title: { contains: query.q, mode: "insensitive" } },
          { outcome: { code: { contains: query.q, mode: "insensitive" } } },
          { outcome: { subStrand: { strand: { learningArea: { name: { contains: query.q, mode: "insensitive" } } } } } },
        ],
      }
    : {};

  const [total, rows] = await Promise.all([
    prisma.lesson.count({ where }),
    prisma.lesson.findMany({
      where,
      orderBy: [{ status: "asc" }, { title: "asc" }],
      skip,
      take: pageSize,
      select: {
        id: true,
        title: true,
        content: true,
        status: true,
        reviewNote: true,
        reviewedAt: true,
        outcome: {
          select: {
            code: true,
            subStrand: {
              select: {
                strand: {
                  select: {
                    learningArea: {
                      select: {
                        name: true,
                        grade: {
                          select: {
                            level: true,
                            curriculumVersion: {
                              select: { id: true, name: true, version: true, status: true },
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
        },
      },
    }),
  ]);

  return {
    lessons: rows.map((l) => {
      const grade = l.outcome.subStrand.strand.learningArea.grade;
      return {
        id: l.id,
        title: l.title,
        content: l.content,
        status: l.status,
        reviewNote: l.reviewNote,
        reviewedAt: l.reviewedAt?.toISOString() ?? null,
        outcomeCode: l.outcome.code,
        learningArea: l.outcome.subStrand.strand.learningArea.name,
        gradeLevel: grade.level,
        versionId: grade.curriculumVersion.id,
        versionName: grade.curriculumVersion.name,
        versionNumber: grade.curriculumVersion.version,
        versionStatus: grade.curriculumVersion.status,
      };
    }),
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

/** JQ-208 / N-01: per-lesson content approval workflow. */
export async function reviewLesson(lessonId: string, input: LessonReviewInput, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const lesson = await tx.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        status: true,
        outcome: {
          select: {
            subStrand: {
              select: {
                strand: {
                  select: { learningArea: { select: { grade: { select: { curriculumVersion: { select: { status: true } } } } } } },
                },
              },
            },
          },
        },
      },
    });
    if (!lesson) throw notFound("Lesson");

    const now = new Date();
    const versionStatus = lesson.outcome.subStrand.strand.learningArea.grade.curriculumVersion.status;
    const noteText = input.reviewNote?.trim();
    const reviewNote =
      input.decision === "REJECTED"
        ? `Rejected: ${noteText || "Needs revision before publishing."}`
        : `Approved${noteText ? `: ${noteText}` : ""}`;

    const nextStatus =
      input.decision === "REJECTED" && versionStatus === "PUBLISHED"
        ? "DRAFT"
        : input.decision === "APPROVED" && versionStatus === "PUBLISHED"
          ? "PUBLISHED"
          : lesson.status;

    const updated = await tx.lesson.update({
      where: { id: lessonId },
      data: {
        status: nextStatus,
        reviewNote,
        reviewedAt: now,
      },
    });
    await tx.auditLog.create({
      data: { actorId, action: `LESSON_REVIEW_${input.decision}`, target: lessonId },
    });
    return updated;
  });
}

/** B-04 / T-06: edit lesson title/content inside a DRAFT curriculum version only. */
export async function updateDraftLesson(
  lessonId: string,
  input: { title: string; content: string },
  actorId: string,
) {
  return prisma.$transaction(async (tx) => {
    const lesson = await tx.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        outcome: {
          select: {
            subStrand: {
              select: {
                strand: {
                  select: { learningArea: { select: { grade: { select: { curriculumVersion: { select: { status: true } } } } } } },
                },
              },
            },
          },
        },
      },
    });
    if (!lesson) throw notFound("Lesson");
    if (lesson.outcome.subStrand.strand.learningArea.grade.curriculumVersion.status !== "DRAFT") {
      throw new AppError(409, "NOT_DRAFT", "Only lessons inside a DRAFT version can be edited directly. Clone the version first.");
    }
    const updated = await tx.lesson.update({
      where: { id: lessonId },
      data: { title: input.title, content: input.content, reviewNote: null, reviewedAt: null },
    });
    await tx.auditLog.create({ data: { actorId, action: "DRAFT_LESSON_UPDATED", target: lessonId } });
    return updated;
  });
}

export const listVersions = () =>
  prisma.curriculumVersion.findMany({ orderBy: [{ name: "asc" }, { version: "desc" }] });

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
