import type { Prisma } from "@prisma/client";
import type { GuardianConsentInput, ListPaginationQuery } from "@jq/validation";
import type { GuardianChildSummary, Role } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";
import { createUserNotification } from "../notifications/notifications.service";
import { learnerConsentPurposesFor, requireLearnerPurpose } from "./consent-policy";

const DEFAULT_POLICY_VERSION = "2026.12";

/** Grade levels a learner is enrolled in. */
export async function learnerGradeLevels(learnerId: string): Promise<number[]> {
  const rows = await prisma.classroomMember.findMany({
    where: { userId: learnerId, memberType: "LEARNER" },
    select: { classroom: { select: { gradeLevel: true } } },
  });
  return [...new Set(rows.map((r) => r.classroom.gradeLevel))];
}

export async function teacherClassrooms(teacherId: string, query: Partial<ListPaginationQuery> = {}) {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;
  const where: Prisma.ClassroomWhereInput = {
    members: { some: { userId: teacherId, memberType: "TEACHER" } },
    ...(query.q ? { name: { contains: query.q, mode: "insensitive" } } : {}),
  };

  const [total, classrooms] = await Promise.all([
    prisma.classroom.count({ where }),
    prisma.classroom.findMany({
      where,
      select: {
        id: true,
        name: true,
        gradeLevel: true,
        members: { where: { memberType: "LEARNER" }, select: { user: { select: { id: true, displayName: true } } } },
      },
      orderBy: { name: "asc" },
      skip,
      take: pageSize,
    }),
  ]);

  return {
    classrooms,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function guardianChildren(guardianId: string): Promise<GuardianChildSummary[]> {
  const [rows, consentRows, erasureRows] = await Promise.all([
    prisma.guardianRelationship.findMany({
      where: { guardianId },
      select: {
        relationship: true,
        consentGranted: true,
        consentRecordedAt: true,
        consentNote: true,
        learner: { select: { id: true, displayName: true, schoolIssuedId: true } },
      },
    }),
    prisma.consentRecord.findMany({
      where: { guardianId },
      orderBy: { recordedAt: "desc" },
      take: 60,
    }),
    prisma.erasureRequest.findMany({
      where: { guardianId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  const consentByLearner = await learnerConsentPurposesFor(rows.map((row) => row.learner.id));

  return rows.map((r) => {
    const childConsents = consentRows.filter((c) => c.learnerId === r.learner.id).slice(0, 10);
    const latestErasure = erasureRows.find((e) => e.learnerId === r.learner.id) ?? null;
    return {
      relationship: r.relationship,
      consentGranted: r.consentGranted,
      consentPurposes: consentByLearner.get(r.learner.id),
      consentRecordedAt: r.consentRecordedAt?.toISOString() ?? null,
      consentNote: r.consentNote,
      policyVersion: childConsents[0]?.policyVersion ?? DEFAULT_POLICY_VERSION,
      consentHistory: childConsents.map((c) => ({
        id: c.id,
        purpose: c.purpose,
        policyVersion: c.policyVersion,
        granted: c.granted,
        note: c.note,
        recordedAt: c.recordedAt.toISOString(),
      })),
      latestErasureRequest: latestErasure
        ? {
            id: latestErasure.id,
            status: latestErasure.status,
            reason: latestErasure.reason,
            createdAt: latestErasure.createdAt.toISOString(),
          }
        : null,
      learner: r.learner,
    };
  });
}

/** JQ-805 / B-06: guardian records or withdraws consent with append-only audit trail per purpose. */
export async function updateGuardianConsent(guardianId: string, learnerId: string, input: GuardianConsentInput) {
  return prisma.$transaction(async (tx) => {
    const link = await tx.guardianRelationship.findUnique({
      where: { guardianId_learnerId: { guardianId, learnerId } },
      select: { guardianId: true },
    });
    if (!link) throw notFound("Learner");

    const now = new Date();
    const policyVersion = input.policyVersion ?? DEFAULT_POLICY_VERSION;
    const purposes = input.purposeDecisions;
    const consentGranted = Object.values(purposes).every(Boolean);

    const updated = await tx.guardianRelationship.update({
      where: { guardianId_learnerId: { guardianId, learnerId } },
      data: {
        consentGranted,
        consentRecordedAt: now,
        consentNote: input.consentNote ?? null,
      },
      select: {
        consentGranted: true,
        consentRecordedAt: true,
        consentNote: true,
      },
    });

    await tx.consentRecord.createMany({
      data: Object.entries(purposes).map(([purpose, granted]) => ({
        guardianId,
        learnerId,
        purpose,
        policyVersion,
        granted,
        note: input.consentNote ?? null,
        recordedAt: now,
      })),
    });

    await tx.auditLog.create({
      data: {
        actorId: guardianId,
        action: consentGranted ? "GUARDIAN_CONSENT_GRANTED" : "GUARDIAN_CONSENT_UPDATED",
        target: `${learnerId}:${policyVersion}`,
      },
    });
    return {
      consentGranted: updated.consentGranted,
      consentRecordedAt: updated.consentRecordedAt?.toISOString() ?? null,
      consentNote: updated.consentNote,
      policyVersion,
      purposeDecisions: purposes,
    };
  });
}

/** JQ-805 / B-03: guardian submits a tracked child data erasure request to platform admins. */
export async function requestLearnerErasure(guardianId: string, learnerId: string) {
  return prisma.$transaction(async (tx) => {
    const link = await tx.guardianRelationship.findUnique({
      where: { guardianId_learnerId: { guardianId, learnerId } },
      select: { learnerId: true, learner: { select: { displayName: true } } },
    });
    if (!link) throw notFound("Learner");

    const existing = await tx.erasureRequest.findFirst({
      where: { guardianId, learnerId, status: { in: ["PENDING", "APPROVED"] } },
      orderBy: { createdAt: "desc" },
    });
    if (existing) {
      return {
        requested: true,
        requestId: existing.id,
        status: existing.status,
        message: "A deletion request for this learner is already open.",
      };
    }

    const requestRecord = await tx.erasureRequest.create({
      data: { guardianId, learnerId, status: "PENDING" },
    });

    const admins = await tx.user.findMany({
      where: { status: "ACTIVE", erasedAt: null, roles: { some: { role: { name: "ADMIN" } } } },
      select: { id: true },
    });
    for (const admin of admins) {
      await createUserNotification(
        tx,
        admin.id,
        "Child data erasure request",
        `A parent/guardian requested account erasure review for ${link.learner.displayName}.`,
        { type: "ERASURE_REQUEST", source: "parent" },
      );
    }
    await tx.auditLog.create({
      data: { actorId: guardianId, action: "GUARDIAN_ERASURE_REQUESTED", target: `${learnerId}:${requestRecord.id}` },
    });
    return {
      requested: true,
      requestId: requestRecord.id,
      status: requestRecord.status,
      message: "Your deletion request has been submitted for administrator review.",
    };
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
    if (shared) {
      await requireLearnerPurpose(learnerId, "teacher_feedback");
      return;
    }
  }
  if (viewer.roles.includes("PARENT")) {
    const link = await prisma.guardianRelationship.findUnique({
      where: { guardianId_learnerId: { guardianId: viewer.userId, learnerId } },
    });
    if (link) return;
  }
  throw notFound("Learner");
}
