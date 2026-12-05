import { CONSENT_PURPOSES } from "@jq/validation";
import { prisma } from "../src/infrastructure/database/prisma";

/** Test-only: links a guardian who has allowed every purpose, because access is denied without consent. */
export async function grantAllConsent(learnerId: string) {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: "PARENT" } });
  const guardian = await prisma.user.create({
    data: {
      email: `guardian-${learnerId}@jifunze.test`,
      displayName: "Test Guardian",
      passwordHash: "not-a-login",
      roles: { create: { roleId: role.id } },
    },
  });
  await prisma.guardianRelationship.create({
    data: { guardianId: guardian.id, learnerId, relationship: "Parent", consentGranted: true },
  });
  await prisma.consentRecord.createMany({
    data: CONSENT_PURPOSES.map((purpose) => ({
      guardianId: guardian.id,
      learnerId,
      purpose,
      policyVersion: "test",
      granted: true,
    })),
  });
}
