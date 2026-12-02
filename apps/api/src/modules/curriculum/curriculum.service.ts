import { randomBytes } from "node:crypto";
import type { CurriculumImport, LessonReviewInput } from "@jq/validation";
import type { AdminLessonReviewItem, PublicOutline } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";
import { summarizeLessonApprovals, unapprovedLessonCount } from "./lesson-approval";

const opaqueKey = () => randomBytes(6).toString("base64url");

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

/** Publish a draft. Every lesson in the draft must have an approved review (JQ-208). */
export async function publishVersion(id: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    // Serialise publishing so two versions can never both be live.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('curriculum-publish'))`;
    const v = await tx.curriculumVersion.findUnique({ where: { id } });
    if (!v) throw notFound("Curriculum version");
    if (v.status !== "DRAFT") throw new AppError(409, "NOT_DRAFT", "Only a draft version can be published");
    const lessons = await tx.lesson.findMany({
      where: { outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: id } } } } } },
      select: {
        id: true,
        reviews: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1, select: { decision: true } },
      },
    });
    const unapproved = unapprovedLessonCount(
      lessons.map((lesson) => ({ latestDecision: lesson.reviews[0]?.decision ?? null })),
    );
    if (unapproved > 0) {
      throw new AppError(
        409,
        "LESSONS_NOT_APPROVED",
        `${unapproved} lesson(s) in this draft do not have an approved review`,
      );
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

/** JQ-208: record an approval or rejection for a lesson inside a DRAFT curriculum version. */
export async function reviewLesson(lessonId: string, reviewerId: string, input: LessonReviewInput) {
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
                  select: {
                    learningArea: {
                      select: { grade: { select: { curriculumVersion: { select: { status: true } } } } },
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
    const versionStatus = lesson.outcome.subStrand.strand.learningArea.grade.curriculumVersion.status;
    if (versionStatus !== "DRAFT") {
      throw new AppError(409, "VERSION_NOT_DRAFT", "Only lessons in a draft curriculum version can be reviewed");
    }
    const review = await tx.lessonReview.create({
      data: {
        lessonId,
        reviewerId,
        decision: input.decision,
        notes: input.notes || null,
      },
      select: {
        id: true,
        lessonId: true,
        decision: true,
        notes: true,
        createdAt: true,
        reviewer: { select: { id: true, displayName: true } },
      },
    });
    await tx.auditLog.create({
      data: { actorId: reviewerId, action: `LESSON_REVIEW_${input.decision}`, target: lessonId },
    });
    return review;
  });
}

/** JQ-208: list lessons (defaulting to DRAFT versions) with their latest review status. */
export async function listLessonsForReview(versionId?: string): Promise<AdminLessonReviewItem[]> {
  const lessons = await prisma.lesson.findMany({
    where: versionId
      ? { outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: versionId } } } } } }
      : { outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersion: { status: "DRAFT" } } } } } } },
    orderBy: [{ id: "asc" }],
    select: {
      id: true,
      title: true,
      content: true,
      status: true,
      _count: { select: { activities: true } },
      reviews: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 1,
        select: {
          id: true,
          decision: true,
          notes: true,
          createdAt: true,
          reviewer: { select: { id: true, displayName: true } },
        },
      },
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
                          curriculumVersion: { select: { id: true, name: true, version: true, status: true } },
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
  return lessons
    .map((l) => {
      const area = l.outcome.subStrand.strand.learningArea;
      const latest = l.reviews[0];
      return {
        id: l.id,
        title: l.title,
        content: l.content,
        status: l.status,
        activityCount: l._count.activities,
        version: area.grade.curriculumVersion,
        gradeLevel: area.grade.level,
        learningArea: area.name,
        strand: l.outcome.subStrand.strand.title,
        subStrand: l.outcome.subStrand.title,
        outcome: { code: l.outcome.code, description: l.outcome.description },
        latestReview: latest
          ? {
              id: latest.id,
              decision: latest.decision,
              notes: latest.notes,
              createdAt: latest.createdAt.toISOString(),
              reviewer: latest.reviewer,
            }
          : null,
      };
    })
    .sort(
      (a, b) =>
        a.version.name.localeCompare(b.version.name) ||
        a.gradeLevel - b.gradeLevel ||
        a.learningArea.localeCompare(b.learningArea) ||
        a.outcome.code.localeCompare(b.outcome.code) ||
        a.title.localeCompare(b.title),
    );
}

export async function listVersions() {
  const [versions, lessons] = await Promise.all([
    prisma.curriculumVersion.findMany({ orderBy: [{ name: "asc" }, { version: "desc" }] }),
    prisma.lesson.findMany({
      select: {
        outcome: {
          select: {
            subStrand: {
              select: {
                strand: { select: { learningArea: { select: { grade: { select: { curriculumVersionId: true } } } } } },
              },
            },
          },
        },
        reviews: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1, select: { decision: true } },
      },
    }),
  ]);
  const byVersion = new Map<string, { latestDecision: "APPROVED" | "REJECTED" | null }[]>();
  for (const lesson of lessons) {
    const versionId = lesson.outcome.subStrand.strand.learningArea.grade.curriculumVersionId;
    const list = byVersion.get(versionId) ?? [];
    list.push({ latestDecision: lesson.reviews[0]?.decision ?? null });
    byVersion.set(versionId, list);
  }
  return versions.map((v) => ({
    ...v,
    approvalSummary: summarizeLessonApprovals(byVersion.get(v.id) ?? []),
  }));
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
