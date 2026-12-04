import type {
  AdminUserCreateInput,
  AdminUserListQuery,
  ErasureReviewInput,
  ListPaginationQuery,
} from "@jq/validation";
import type { AdminUserListResponse, ErasureRequestRecord, PaginationMeta, Role } from "@jq/shared-types";
import { Prisma } from "@prisma/client";
import { prisma } from "../../infrastructure/database/prisma";
import { logger, serializeError } from "../../infrastructure/logging/logger";
import { deletePrivateMedia } from "../../infrastructure/storage/s3";
import { AppError, notFound } from "../../shared/errors";
import { hashPassword } from "../auth/auth.service";
import { createUserNotification } from "../notifications/notifications.service";

export async function createAdminUser(input: AdminUserCreateInput, actorId: string) {
  const passwordHash = await hashPassword(input.temporaryPassword);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email ?? null,
        schoolIssuedId: input.schoolIssuedId ?? null,
        displayName: input.displayName,
        passwordHash,
        mustChangePassword: true,
        roles: { create: { role: { connect: { name: input.role } } } },
      },
      include: { roles: { include: { role: true } } },
    });
    await tx.auditLog.create({
      data: { actorId, action: "USER_CREATED", target: user.id },
    });
    return {
      id: user.id,
      email: user.email,
      schoolIssuedId: user.schoolIssuedId,
      displayName: user.displayName,
      roles: user.roles.map(({ role }) => role.name),
      mustChangePassword: user.mustChangePassword,
    };
  });
}

/** JQ-107: paginated admin user search. Never selects or returns passwordHash. */
export async function listAdminUsers(query: AdminUserListQuery): Promise<AdminUserListResponse> {
  const where: Prisma.UserWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.role ? { roles: { some: { role: { name: query.role } } } } : {}),
    ...(query.q
      ? {
          OR: [
            { displayName: { contains: query.q, mode: "insensitive" } },
            { email: { contains: query.q, mode: "insensitive" } },
            { schoolIssuedId: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.pageSize;
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { displayName: "asc" }],
      skip,
      take: query.pageSize,
      select: {
        id: true,
        displayName: true,
        email: true,
        schoolIssuedId: true,
        status: true,
        mustChangePassword: true,
        erasedAt: true,
        createdAt: true,
        roles: { select: { role: { select: { name: true } } } },
      },
    }),
  ]);

  return {
    users: rows.map((u) => ({
      id: u.id,
      displayName: u.displayName,
      email: u.email,
      schoolIssuedId: u.schoolIssuedId,
      status: u.status,
      mustChangePassword: u.mustChangePassword,
      erasedAt: u.erasedAt?.toISOString() ?? null,
      roles: u.roles.map((r) => r.role.name as Role),
      createdAt: u.createdAt.toISOString(),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

/** B-04 / T-06: activate or deactivate user accounts (preventing self or last-admin lockout). */
export async function updateUserStatus(
  targetUserId: string,
  status: "ACTIVE" | "DISABLED",
  actorId: string,
) {
  if (targetUserId === actorId && status === "DISABLED") {
    throw new AppError(400, "CANNOT_DISABLE_SELF", "Administrators cannot disable their own active account");
  }
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, status: true, erasedAt: true, roles: { select: { role: { select: { name: true } } } } },
    });
    if (!user) throw notFound("User");
    if (user.erasedAt) {
      throw new AppError(409, "USER_ERASED", "An erased account cannot be reactivated");
    }
    if (status === "DISABLED" && user.roles.some((r) => r.role.name === "ADMIN")) {
      const activeAdmins = await tx.userRole.count({
        where: { role: { name: "ADMIN" }, user: { status: "ACTIVE", erasedAt: null } },
      });
      if (activeAdmins <= 1) {
        throw new AppError(409, "LAST_ADMIN", "Cannot disable the last active administrator");
      }
    }

    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: { status },
      select: { id: true, status: true },
    });
    if (status === "DISABLED") {
      await tx.session.deleteMany({ where: { userId: targetUserId } });
    }
    await tx.auditLog.create({
      data: {
        actorId,
        action: status === "DISABLED" ? "USER_DISABLED" : "USER_ACTIVATED",
        target: targetUserId,
      },
    });
    return updated;
  });
}

/**
 * JQ-805 / B-03: right to erasure / anonymisation for child & user PII.
 * Clears identifying profile fields, sessions, tokens, memberships, AI logs, consent links,
 * and unreferenced uploaded media, while preserving anonymous audit references.
 */
export async function eraseUserData(targetUserId: string, actorId: string) {
  if (targetUserId === actorId) {
    throw new AppError(400, "CANNOT_ERASE_SELF", "Administrators cannot erase their own active account");
  }

  let deletedObjectKeys: string[] = [];
  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, erasedAt: true, roles: { select: { role: { select: { name: true } } } } },
    });
    if (!user) throw notFound("User");
    if (user.erasedAt) {
      return { id: user.id, erasedAt: user.erasedAt.toISOString(), alreadyErased: true };
    }
    if (user.roles.some((r) => r.role.name === "ADMIN")) {
      const activeAdmins = await tx.userRole.count({
        where: { role: { name: "ADMIN" }, user: { status: "ACTIVE", erasedAt: null } },
      });
      if (activeAdmins <= 1) {
        throw new AppError(409, "LAST_ADMIN", "Cannot erase the last active administrator");
      }
    }

    const erasedAt = new Date();
    const unreferencedAssets = await tx.mediaAsset.findMany({
      where: { uploadedById: targetUserId, questions: { none: {} } },
      select: { id: true, objectKey: true },
    });
    deletedObjectKeys = unreferencedAssets.map((a) => a.objectKey);
    if (unreferencedAssets.length) {
      await tx.mediaAsset.deleteMany({ where: { id: { in: unreferencedAssets.map((a) => a.id) } } });
    }

    await tx.session.deleteMany({ where: { userId: targetUserId } });
    await tx.passwordResetToken.deleteMany({ where: { userId: targetUserId } });
    await tx.notification.deleteMany({ where: { userId: targetUserId } });
    await tx.notificationPreference.deleteMany({ where: { userId: targetUserId } });
    await tx.consentRecord.deleteMany({
      where: { OR: [{ guardianId: targetUserId }, { learnerId: targetUserId }] },
    });
    await tx.guardianRelationship.deleteMany({
      where: { OR: [{ guardianId: targetUserId }, { learnerId: targetUserId }] },
    });
    await tx.classroomMember.deleteMany({ where: { userId: targetUserId } });
    await tx.schoolMembership.deleteMany({ where: { userId: targetUserId } });
    await tx.aiInteraction.deleteMany({ where: { learnerId: targetUserId } });
    await tx.practicalEvidence.deleteMany({ where: { learnerId: targetUserId } });
    await tx.erasureRequest.updateMany({
      where: { learnerId: targetUserId, status: { in: ["PENDING", "APPROVED"] } },
      data: { status: "COMPLETED", reviewedById: actorId, reviewedAt: erasedAt, completedAt: erasedAt },
    });

    await tx.user.update({
      where: { id: targetUserId },
      data: {
        displayName: "Erased user",
        email: null,
        schoolIssuedId: null,
        passwordHash: "!ERASED!",
        status: "DISABLED",
        mustChangePassword: false,
        leaderboardOptIn: false,
        leaderboardAlias: null,
        erasedAt,
      },
    });
    await tx.auditLog.create({
      data: { actorId, action: "USER_DATA_ERASED", target: targetUserId },
    });
    return { id: targetUserId, erasedAt: erasedAt.toISOString(), alreadyErased: false };
  });

  if (deletedObjectKeys.length) {
    await Promise.all(
      deletedObjectKeys.map((key) =>
        deletePrivateMedia(key).catch((err: unknown) => {
          logger.warn("Media cleanup during user erasure failed", { key, error: serializeError(err) });
        }),
      ),
    );
  }
  return result;
}

/** B-03 / T-05: paginated admin queue of guardian-submitted child erasure requests. */
export async function listErasureRequests(
  query: Partial<ListPaginationQuery> = {},
): Promise<{ requests: ErasureRequestRecord[]; pagination: PaginationMeta }> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where: Prisma.ErasureRequestWhereInput = query.q
    ? {
        OR: [
          { guardian: { displayName: { contains: query.q, mode: "insensitive" } } },
          { guardian: { email: { contains: query.q, mode: "insensitive" } } },
          { learner: { displayName: { contains: query.q, mode: "insensitive" } } },
          { learner: { schoolIssuedId: { contains: query.q, mode: "insensitive" } } },
        ],
      }
    : {};

  const [total, rows] = await Promise.all([
    prisma.erasureRequest.count({ where }),
    prisma.erasureRequest.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip,
      take: pageSize,
      include: {
        guardian: { select: { id: true, displayName: true, email: true } },
        learner: { select: { id: true, displayName: true, schoolIssuedId: true } },
      },
    }),
  ]);

  return {
    requests: rows.map((r) => ({
      id: r.id,
      guardianId: r.guardianId,
      guardianName: r.guardian.displayName,
      guardianEmail: r.guardian.email,
      learnerId: r.learnerId,
      learnerName: r.learner.displayName,
      learnerSchoolId: r.learner.schoolIssuedId,
      status: r.status,
      reason: r.reason,
      reviewedAt: r.reviewedAt?.toISOString() ?? null,
      completedAt: r.completedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

/** B-03 / T-05: admin approves, rejects, or completes a guardian's child erasure request. */
export async function reviewErasureRequest(requestId: string, input: ErasureReviewInput, actorId: string) {
  const existing = await prisma.erasureRequest.findUnique({
    where: { id: requestId },
    include: {
      learner: { select: { displayName: true } },
    },
  });
  if (!existing) throw notFound("Erasure request");
  if (existing.status === "COMPLETED" || existing.status === "REJECTED") {
    throw new AppError(409, "ALREADY_REVIEWED", "This erasure request has already been closed");
  }

  if (input.status === "COMPLETED") {
    const childName = existing.learner.displayName;
    await eraseUserData(existing.learnerId, actorId);
    const updated = await prisma.erasureRequest.update({
      where: { id: requestId },
      data: {
        status: "COMPLETED",
        reason: input.reason ?? existing.reason ?? null,
        reviewedById: actorId,
        reviewedAt: new Date(),
        completedAt: new Date(),
      },
    });
    await prisma.$transaction(async (tx) => {
      await createUserNotification(
        tx,
        existing.guardianId,
        "Data deletion completed",
        `The deletion request for ${childName} has been completed.`,
        { type: "ERASURE_UPDATE", source: "admin" },
      );
      await tx.auditLog.create({
        data: { actorId, action: "ERASURE_REQUEST_COMPLETED", target: requestId },
      });
    });
    return updated;
  }

  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const updated = await tx.erasureRequest.update({
      where: { id: requestId },
      data: {
        status: input.status,
        reason: input.reason ?? null,
        reviewedById: actorId,
        reviewedAt: now,
      },
    });
    await createUserNotification(
      tx,
      existing.guardianId,
      input.status === "APPROVED" ? "Data deletion approved" : "Data deletion request updated",
      input.status === "APPROVED"
        ? `Your deletion request for ${existing.learner.displayName} was approved and is queued for completion.`
        : `Your deletion request for ${existing.learner.displayName} could not be completed: ${input.reason}`,
      { type: "ERASURE_UPDATE", source: "admin" },
    );
    await tx.auditLog.create({
      data: { actorId, action: `ERASURE_REQUEST_${input.status}`, target: requestId },
    });
    return updated;
  });
}

/** JQ-805: retention purge for expired sessions, reset tokens, and expired contact messages. */
export async function purgeExpiredRecords(actorId: string) {
  const now = new Date();
  const usedTokenCutoff = new Date(now.getTime() - 7 * 86_400_000);
  return prisma.$transaction(async (tx) => {
    const [sessions, resetTokens, contactMessages] = await Promise.all([
      tx.session.deleteMany({ where: { expiresAt: { lt: now } } }),
      tx.passwordResetToken.deleteMany({
        where: {
          OR: [{ expiresAt: { lt: now } }, { usedAt: { lt: usedTokenCutoff } }],
        },
      }),
      tx.contactMessage.deleteMany({ where: { retentionExpiresAt: { lt: now } } }),
    ]);
    await tx.auditLog.create({
      data: {
        actorId,
        action: "RETENTION_PURGE_RUN",
        target: `sessions:${sessions.count},tokens:${resetTokens.count},contact:${contactMessages.count}`,
      },
    });
    return {
      purgedSessions: sessions.count,
      purgedResetTokens: resetTokens.count,
      purgedContactMessages: contactMessages.count,
    };
  });
}
