import type { AdminUserCreateInput, AdminUserListQuery } from "@jq/validation";
import type { AdminUserListResponse, Role } from "@jq/shared-types";
import { Prisma } from "@prisma/client";
import { prisma } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";
import { hashPassword } from "../auth/auth.service";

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

/**
 * JQ-805: right to erasure / anonymisation for child & user PII.
 * Clears identifying profile fields, sessions, tokens, memberships, and AI logs,
 * while preserving anonymous audit references.
 */
export async function eraseUserData(targetUserId: string, actorId: string) {
  if (targetUserId === actorId) {
    throw new AppError(400, "CANNOT_ERASE_SELF", "Administrators cannot erase their own active account");
  }
  return prisma.$transaction(async (tx) => {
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
    await tx.session.deleteMany({ where: { userId: targetUserId } });
    await tx.passwordResetToken.deleteMany({ where: { userId: targetUserId } });
    await tx.notification.deleteMany({ where: { userId: targetUserId } });
    await tx.notificationPreference.deleteMany({ where: { userId: targetUserId } });
    await tx.guardianRelationship.deleteMany({
      where: { OR: [{ guardianId: targetUserId }, { learnerId: targetUserId }] },
    });
    await tx.classroomMember.deleteMany({ where: { userId: targetUserId } });
    await tx.schoolMembership.deleteMany({ where: { userId: targetUserId } });
    await tx.aiInteraction.deleteMany({ where: { learnerId: targetUserId } });
    await tx.practicalEvidence.deleteMany({ where: { learnerId: targetUserId } });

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
