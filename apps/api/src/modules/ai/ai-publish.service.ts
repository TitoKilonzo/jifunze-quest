import type { Prisma } from "@prisma/client";
import { prisma } from "../../infrastructure/database/prisma";
import { AppError } from "../../shared/errors";
import { buildStableActivityKey } from "../curriculum/curriculum.service";
import { SKIP_LABEL, readQuestionDraft, toQuestionData, type QuestionDraft, type SkipReason } from "./publish-drafts";

const ACTIVITY_TITLE = "AI practice questions";

type Skipped = { id: string; reason: SkipReason; label: string };
const skip = (id: string, reason: SkipReason): Skipped => ({ id, reason, label: SKIP_LABEL[reason] });

/**
 * JQ-609: put APPROVED question drafts into a NEW draft curriculum version.
 *
 * The new version is a copy of the published one (same lessons, activities, questions and
 * stable keys), plus one extra practice activity per outcome that has approved drafts.
 * Nothing becomes visible to learners: the version is a draft and still has to pass the
 * normal lesson approvals (JQ-208) and publish step. A lesson that gets a new activity has no
 * approval in the new version, so it must be approved again. Unchanged lessons keep their
 * APPROVED decision, marked as carried over. Drafts are claimed in the same transaction, so
 * a draft can enter only one version.
 */
export async function publishApprovedDrafts(version: string, actorId: string) {
  const source = await prisma.curriculumVersion.findFirst({ where: { status: "PUBLISHED" } });
  if (!source) throw new AppError(409, "NO_PUBLISHED_VERSION", "There is no published curriculum version to copy");
  if (await prisma.curriculumVersion.findUnique({ where: { name_version: { name: source.name, version } } })) {
    throw new AppError(409, "VERSION_EXISTS", "That version already exists. Use a new version number.");
  }

  const approved = await prisma.aiGeneration.findMany({ where: { status: "APPROVED" }, orderBy: { createdAt: "asc" } });
  const tree = await prisma.grade.findMany({
    where: { curriculumVersionId: source.id },
    orderBy: { level: "asc" },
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
                        orderBy: { id: "asc" },
                        include: {
                          reviews: { orderBy: { createdAt: "desc" }, take: 1 },
                          activities: {
                            include: { questions: { orderBy: { position: "asc" }, include: { options: true } } },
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

  const outcomeIdsWithLesson = new Set<string>();
  const outcomeIds = new Set<string>();
  for (const g of tree)
    for (const a of g.learningAreas)
      for (const s of a.strands)
        for (const ss of s.subStrands)
          for (const o of ss.outcomes) {
            outcomeIds.add(o.id);
            if (o.lessons.length) outcomeIdsWithLesson.add(o.id);
          }

  const skipped: Skipped[] = [];
  const byOutcome = new Map<string, { ids: string[]; questions: QuestionDraft["questions"] }>();
  for (const row of approved) {
    const read = readQuestionDraft(row.content);
    if (!read.ok) {
      skipped.push(skip(row.id, read.reason));
      continue;
    }
    const { outcomeId, questions } = read.draft;
    if (!outcomeIds.has(outcomeId)) skipped.push(skip(row.id, "OUTCOME_NOT_IN_PUBLISHED_VERSION"));
    else if (!outcomeIdsWithLesson.has(outcomeId)) skipped.push(skip(row.id, "OUTCOME_HAS_NO_LESSON"));
    else {
      const entry = byOutcome.get(outcomeId) ?? { ids: [], questions: [] };
      entry.ids.push(row.id);
      entry.questions.push(...questions);
      byOutcome.set(outcomeId, entry);
    }
  }
  if (!byOutcome.size) {
    throw new AppError(409, "NOTHING_TO_PUBLISH", "There are no approved question drafts that can be added");
  }
  const draftIds = [...byOutcome.values()].flatMap((e) => e.ids);

  const created = await prisma.$transaction(
    async (tx) => {
      const claimed = await tx.aiGeneration.updateMany({
        where: { id: { in: draftIds }, status: "APPROVED" },
        data: { status: "PUBLISHED" },
      });
      if (claimed.count !== draftIds.length) {
        throw new AppError(409, "DRAFTS_CHANGED", "Some drafts changed while publishing. Please try again.");
      }
      const note = `Carried over from ${source.name} ${source.version} (lesson unchanged)`;
      const v = await tx.curriculumVersion.create({
        data: {
          name: source.name,
          version,
          sourceNote: `Copy of ${source.name} ${source.version} with reviewed AI practice questions`,
          grades: {
            create: tree.map((g) => ({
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
                            create: ss.outcomes.map((o) => {
                              const added = byOutcome.get(o.id);
                              return {
                                code: o.code,
                                description: o.description,
                                lessons: {
                                  create: o.lessons.map((l, index) => {
                                    const gets = added && index === 0;
                                    const earlier = l.activities.filter((x) =>
                                      x.title.startsWith(ACTIVITY_TITLE),
                                    ).length;
                                    const title = earlier ? `${ACTIVITY_TITLE} (${earlier + 1})` : ACTIVITY_TITLE;
                                    const carried =
                                      !gets && l.reviews[0]?.decision === "APPROVED" ? l.reviews[0] : null;
                                    return {
                                      title: l.title,
                                      content: l.content,
                                      reviews: carried
                                        ? {
                                            create: [
                                              {
                                                reviewerId: carried.reviewerId,
                                                decision: "APPROVED" as const,
                                                notes: note,
                                              },
                                            ],
                                          }
                                        : undefined,
                                      activities: {
                                        create: [
                                          ...l.activities.map((act) => ({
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
                                                answerKey: (q.answerKey ?? {}) as Prisma.InputJsonValue,
                                                mediaAssetId: q.mediaAssetId,
                                                options: {
                                                  create: q.options.map((op) => ({
                                                    key: op.key,
                                                    side: op.side,
                                                    content: op.content,
                                                    position: op.position,
                                                  })),
                                                },
                                              })),
                                            },
                                          })),
                                          ...(gets
                                            ? [
                                                {
                                                  stableKey: buildStableActivityKey({
                                                    gradeLevel: g.level,
                                                    areaName: a.name,
                                                    strandCode: s.code,
                                                    subStrandCode: ss.code,
                                                    outcomeCode: o.code,
                                                    lessonTitle: l.title,
                                                    activityTitle: title,
                                                  }),
                                                  title,
                                                  activityType: "MULTIPLE_CHOICE" as const,
                                                  questions: {
                                                    create: added.questions.map((q, i) => toQuestionData(q, i)),
                                                  },
                                                },
                                              ]
                                            : []),
                                        ],
                                      },
                                    };
                                  }),
                                },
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
        },
      });
      await tx.auditLog.create({ data: { actorId, action: "AI_DRAFTS_PUBLISH", target: v.id } });
      return v;
    },
    { timeout: 120_000, maxWait: 10_000 },
  );

  return {
    version: { id: created.id, name: created.name, version: created.version, status: created.status },
    outcomesChanged: byOutcome.size,
    draftsAdded: draftIds.length,
    questionsAdded: [...byOutcome.values()].reduce((n, e) => n + e.questions.length, 0),
    skipped,
  };
}

/** What the admin sees for one draft. Question drafts show the answer, because the reviewer must check it. */
export async function generationsView() {
  const rows = await prisma.aiGeneration.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { model: { include: { provider: true } }, reviews: { select: { id: true } } },
  });
  const outcomeIds = rows.flatMap((r) =>
    (r.content as { outcomeId?: string })?.outcomeId ? [(r.content as { outcomeId: string }).outcomeId] : [],
  );
  const lessonIds = rows.flatMap((r) =>
    (r.content as { lessonId?: string })?.lessonId ? [(r.content as { lessonId: string }).lessonId] : [],
  );
  const [outcomes, lessons] = await Promise.all([
    prisma.learningOutcome.findMany({
      where: { id: { in: outcomeIds } },
      select: { id: true, code: true, description: true },
    }),
    prisma.lesson.findMany({ where: { id: { in: lessonIds } }, select: { id: true, title: true } }),
  ]);
  const outcomeById = new Map(outcomes.map((o) => [o.id, o]));
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  return rows.map((r) => {
    const c = r.content as Record<string, unknown>;
    const base = {
      id: r.id,
      status: r.status,
      createdAt: r.createdAt,
      promptVersion: r.promptVersion,
      model: `${r.model.provider.providerName}/${r.model.modelName}`,
      reviews: r.reviews.length,
    };
    if (c?.kind === "lesson-summary") {
      return {
        ...base,
        kind: "SUMMARY" as const,
        target: lessonById.get(String(c.lessonId))?.title ?? "Lesson no longer exists",
        summary: String(c.summary ?? ""),
        questions: [],
        publishable: false,
      };
    }
    const read = readQuestionDraft(c);
    const outcome = outcomeById.get(String(c?.outcomeId));
    return {
      ...base,
      kind: "QUESTIONS" as const,
      target: outcome ? `${outcome.code}: ${outcome.description}` : "Outcome no longer exists",
      summary: "",
      questions: Array.isArray(c?.questions)
        ? (c.questions as { content: string; options: string[]; correctIndex: number }[]).map((q) => ({
            content: q.content,
            options: q.options,
            correctIndex: q.correctIndex,
          }))
        : [],
      publishable: read.ok,
    };
  });
}

/** Outcomes and lessons of the published version, so an admin can pick what to generate for. */
export async function generationTargets() {
  const outcomes = await prisma.learningOutcome.findMany({
    where: { subStrand: { strand: { learningArea: { grade: { curriculumVersion: { status: "PUBLISHED" } } } } } },
    orderBy: [{ code: "asc" }],
    take: 300,
    select: {
      id: true,
      code: true,
      description: true,
      lessons: { orderBy: { id: "asc" }, select: { id: true, title: true } },
    },
  });
  return { outcomes };
}
