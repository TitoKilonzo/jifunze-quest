import type { Role } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";

/** Grade levels a learner is enrolled in. */
export async function learnerGradeLevels(learnerId: string): Promise<number[]> {
  const rows = await prisma.classroomMember.findMany({
    where: { userId: learnerId, memberType: "LEARNER" },
    select: { classroom: { select: { gradeLevel: true } } },
  });
  return [...new Set(rows.map((r) => r.classroom.gradeLevel))];
}

export function teacherClassrooms(teacherId: string) {
  return prisma.classroom.findMany({
    where: { members: { some: { userId: teacherId, memberType: "TEACHER" } } },
    select: {
      id: true,
      name: true,
      gradeLevel: true,
      members: { where: { memberType: "LEARNER" }, select: { user: { select: { id: true, displayName: true } } } },
    },
    orderBy: { name: "asc" },
  });
}

import { createUserNotification } from "../notifications/notifications.service";
import type { GuardianConsentInput } from "@jq/validation";

export async function guardianChildren(guardianId: string) {
  const rows = await prisma.guardianRelationship.findMany({
    where: { guardianId },
    select: {
      relationship: true,
      consentGranted: true,
      consentRecordedAt: true,
      consentNote: true,
      learner: { select: { id: true, displayName: true, schoolIssuedId: true } },
    },
  });
  return rows.map((r) => ({
    relationship: r.relationship,
    consentGranted: r.consentGranted,
    consentRecordedAt: r.consentRecordedAt?.toISOString() ?? null,
    consentNote: r.consentNote,
    learner: r.learner,
  }));
}

/** JQ-805: guardian records or withdraws consent for a linked learner. */
export async function updateGuardianConsent(guardianId: string, learnerId: string, input: GuardianConsentInput) {
  return prisma.$transaction(async (tx) => {
    const link = await tx.guardianRelationship.findUnique({
      where: { guardianId_learnerId: { guardianId, learnerId } },
      select: { guardianId: true },
    });
    if (!link) throw notFound("Learner");

    const updated = await tx.guardianRelationship.update({
      where: { guardianId_learnerId: { guardianId, learnerId } },
      data: {
        consentGranted: input.consentGranted,
        consentRecordedAt: new Date(),
        consentNote: input.consentNote ?? null,
      },
      select: {
        consentGranted: true,
        consentRecordedAt: true,
        consentNote: true,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: guardianId,
        action: input.consentGranted ? "GUARDIAN_CONSENT_GRANTED" : "GUARDIAN_CONSENT_WITHDRAWN",
        target: learnerId,
      },
    });
    return {
      consentGranted: updated.consentGranted,
      consentRecordedAt: updated.consentRecordedAt?.toISOString() ?? null,
      consentNote: updated.consentNote,
    };
  });
}

/** JQ-805: guardian submits a child data erasure request to school/platform admins. */
export async function requestLearnerErasure(guardianId: string, learnerId: string) {
  return prisma.$transaction(async (tx) => {
    const link = await tx.guardianRelationship.findUnique({
      where: { guardianId_learnerId: { guardianId, learnerId } },
      select: { learnerId: true },
    });
    if (!link) throw notFound("Learner");

    const admins = await tx.user.findMany({
      where: { status: "ACTIVE", erasedAt: null, roles: { some: { role: { name: "ADMIN" } } } },
      select: { id: true },
    });
    for (const admin of admins) {
      await createUserNotification(
        tx,
        admin.id,
        "Child data erasure request",
        `A parent/guardian requested account erasure review for learner ID ${learnerId}.`,
      );
    }
    await tx.auditLog.create({
      data: { actorId: guardianId, action: "GUARDIAN_ERASURE_REQUESTED", target: learnerId },
    });
    return { requested: true };
  });
}

/**
 * The single rule for "may this user see this learner's records?".
 * Answers 404 (not 403) so callers cannot probe which ids exist.
 */
export async function assertCanViewLearner(viewer: { userId: string; roles: Role[] }, learnerId: string) {
  if (viewer.roles.includes("ADMIN")) return;
  if (viewer.roles.includes("LEARNER") && viewer.userId === learnerId) return;
  if (viewer.roles.includes("TEACHER")) {
    const shared = await prisma.classroomMember.findFirst({
      where: {
        userId: learnerId,
        memberType: "LEARNER",
        classroom: { members: { some: { userId: viewer.userId, memberType: "TEACHER" } } },
      },
    });
    if (shared) return;
  }
  if (viewer.roles.includes("PARENT")) {
    const link = await prisma.guardianRelationship.findUnique({
      where: { guardianId_learnerId: { guardianId: viewer.userId, learnerId } },
    });
    if (link) return;
  }
  throw notFound("Learner");
}
