import { Prisma } from "@prisma/client";
import { CONSENT_PURPOSES, type ConsentPurpose } from "@jq/validation";
import { prisma } from "../../infrastructure/database/prisma";
import { AppError } from "../../shared/errors";

export { CONSENT_PURPOSES };
export type { ConsentPurpose };

export interface PurposeConsentRecord {
  learnerId?: string;
  guardianId: string;
  purpose: string;
  granted: boolean;
  recordedAt: Date;
  id?: string;
}

export function resolveConsentPurposes(
  guardianIds: string[],
  records: PurposeConsentRecord[],
): Record<ConsentPurpose, boolean> {
  const resolved = Object.fromEntries(CONSENT_PURPOSES.map((purpose) => [purpose, guardianIds.length > 0])) as Record<
    ConsentPurpose,
    boolean
  >;

  for (const purpose of CONSENT_PURPOSES) {
    for (const guardianId of guardianIds) {
      const latest = records
        .filter((record) => record.guardianId === guardianId && record.purpose === purpose)
        .sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime() || (b.id ?? "").localeCompare(a.id ?? ""))[0];
      if (!latest?.granted) resolved[purpose] = false;
    }
  }

  return resolved;
}

export async function learnerConsentPurposes(learnerId: string): Promise<Record<ConsentPurpose, boolean>> {
  return (await learnerConsentPurposesFor([learnerId])).get(learnerId)!;
}

export async function learnerConsentPurposesFor(
  learnerIds: string[],
): Promise<Map<string, Record<ConsentPurpose, boolean>>> {
  const ids = [...new Set(learnerIds)];
  const output = new Map<string, Record<ConsentPurpose, boolean>>(
    ids.map((learnerId) => [learnerId, resolveConsentPurposes([], [])]),
  );
  if (!ids.length) return output;

  const relationships = await prisma.guardianRelationship.findMany({
    where: { learnerId: { in: ids } },
    select: { learnerId: true, guardianId: true },
  });
  const guardianIds = [...new Set(relationships.map((relationship) => relationship.guardianId))];
  const records = guardianIds.length
    ? await prisma.$queryRaw<PurposeConsentRecord[]>`
        SELECT DISTINCT ON (learner_id, guardian_id, purpose)
          learner_id AS "learnerId",
          guardian_id AS "guardianId",
          purpose,
          granted,
          recorded_at AS "recordedAt",
          id
        FROM consent_records
        WHERE learner_id IN (${Prisma.join(ids)})
          AND guardian_id IN (${Prisma.join(guardianIds)})
          AND purpose IN (${Prisma.join([...CONSENT_PURPOSES])})
        ORDER BY learner_id, guardian_id, purpose, recorded_at DESC, id DESC
      `
    : [];

  for (const learnerId of ids) {
    const learnerGuardianIds = relationships
      .filter((relationship) => relationship.learnerId === learnerId)
      .map((relationship) => relationship.guardianId);
    output.set(
      learnerId,
      resolveConsentPurposes(
        learnerGuardianIds,
        records.filter((record) => record.learnerId === learnerId),
      ),
    );
  }
  return output;
}

export async function requireLearnerPurpose(learnerId: string, purpose: ConsentPurpose) {
  const purposes = await learnerConsentPurposes(learnerId);
  if (!purposes[purpose]) {
    throw new AppError(403, "CONSENT_REQUIRED", "Guardian consent is required for this feature.");
  }
}

export async function requireLearnersPurpose(learnerIds: string[], purpose: ConsentPurpose) {
  const purposes = await learnerConsentPurposesFor(learnerIds);
  return new Set([...purposes].filter(([, state]) => state[purpose]).map(([learnerId]) => learnerId));
}
