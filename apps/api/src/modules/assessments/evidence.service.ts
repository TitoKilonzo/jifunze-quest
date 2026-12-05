import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";
import { learnerGradeLevels } from "../schools/schools.service";
import { recordPracticalEvidenceProgress } from "../progress/progress.service";
import type { PracticalEvidenceInput } from "@jq/validation";
import { requireLearnerPurpose } from "../schools/consent-policy";

export async function learnerOutcomes(learnerId: string) {
  const gradeLevels = await learnerGradeLevels(learnerId);
  if (!gradeLevels.length) return [];
  return prisma.learningOutcome.findMany({
    where: {
      lessons: { some: { status: "PUBLISHED" } },
      subStrand: {
        strand: {
          learningArea: {
            grade: {
              level: { in: gradeLevels },
              curriculumVersion: { status: "PUBLISHED" },
            },
          },
        },
      },
    },
    select: { id: true, code: true, description: true },
    orderBy: { code: "asc" },
  });
}

export async function addPracticalEvidence(teacherId: string, learnerId: string, input: PracticalEvidenceInput) {
  await requireLearnerPurpose(learnerId, "teacher_feedback");
  await requireLearnerPurpose(learnerId, "assessment_results");
  await requireLearnerPurpose(learnerId, "learning_progress");
  const availableOutcomes = await learnerOutcomes(learnerId);
  if (!availableOutcomes.some(({ id }) => id === input.outcomeId)) throw notFound("Learner outcome");

  return prisma.$transaction(async (tx) => {
    const learner = await tx.user.findFirst({
      where: { id: learnerId, status: "ACTIVE", roles: { some: { role: { name: "LEARNER" } } } },
      select: { id: true },
    });
    if (!learner) throw notFound("Learner");

    const evidence = await tx.practicalEvidence.create({
      data: {
        learnerId,
        teacherId,
        outcomeId: input.outcomeId,
        score: input.score,
        observation: input.observation,
      },
    });
    await recordPracticalEvidenceProgress(tx, {
      learnerId,
      outcomeId: input.outcomeId,
      sourceId: evidence.id,
      score: input.score,
    });
    await tx.auditLog.create({
      data: { actorId: teacherId, action: "PRACTICAL_EVIDENCE_ADDED", target: evidence.id },
    });
    return evidence;
  });
}
