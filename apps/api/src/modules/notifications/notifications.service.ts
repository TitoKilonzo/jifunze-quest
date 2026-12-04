import type { Prisma } from "@prisma/client";
import type { ListPaginationQuery, NotificationPreferenceInput } from "@jq/validation";
import { prisma } from "../../infrastructure/database/prisma";
import { isSmtpConfigured, sendUserNotificationEmail } from "../../infrastructure/email/smtp";
import { logger, serializeError } from "../../infrastructure/logging/logger";
import { notFound } from "../../shared/errors";

export type NotificationType =
  | "ASSIGNMENT"
  | "RESULT_READY"
  | "ERASURE_REQUEST"
  | "ERASURE_UPDATE"
  | "CLASSROOM"
  | "SYSTEM";

export async function listNotifications(userId: string, query: Partial<ListPaginationQuery> = {}) {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const [total, notifications, unreadCount, preference] = await Promise.all([
    prisma.notification.count({ where: { userId } }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.notificationPreference.findUnique({ where: { userId } }),
  ]);

  return {
    notifications,
    unreadCount,
    inAppEnabled: preference?.inAppEnabled ?? true,
    emailEnabled: preference?.emailEnabled ?? false,
    assignmentAlerts: preference?.assignmentAlerts ?? true,
    resultAlerts: preference?.resultAlerts ?? true,
    erasureAlerts: preference?.erasureAlerts ?? true,
    smtpConfigured: isSmtpConfigured(),
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function setNotificationPreference(userId: string, input: NotificationPreferenceInput) {
  return prisma.notificationPreference.upsert({
    where: { userId },
    create: {
      userId,
      inAppEnabled: input.inAppEnabled,
      emailEnabled: input.emailEnabled ?? false,
      assignmentAlerts: input.assignmentAlerts ?? true,
      resultAlerts: input.resultAlerts ?? true,
      erasureAlerts: input.erasureAlerts ?? true,
    },
    update: {
      inAppEnabled: input.inAppEnabled,
      ...(input.emailEnabled !== undefined ? { emailEnabled: input.emailEnabled } : {}),
      ...(input.assignmentAlerts !== undefined ? { assignmentAlerts: input.assignmentAlerts } : {}),
      ...(input.resultAlerts !== undefined ? { resultAlerts: input.resultAlerts } : {}),
      ...(input.erasureAlerts !== undefined ? { erasureAlerts: input.erasureAlerts } : {}),
    },
  });
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { readAt: new Date() },
  });
  if (!result.count) throw notFound("Notification");
}

function isEventEnabled(
  type: NotificationType,
  pref: {
    assignmentAlerts: boolean;
    resultAlerts: boolean;
    erasureAlerts: boolean;
  } | null,
) {
  if (!pref) return true;
  if (type === "ASSIGNMENT") return pref.assignmentAlerts;
  if (type === "RESULT_READY") return pref.resultAlerts;
  if (type === "ERASURE_REQUEST" || type === "ERASURE_UPDATE") return pref.erasureAlerts;
  return true;
}

export async function createUserNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  title: string,
  body: string,
  meta: { type?: NotificationType; source?: "system" | "teacher" | "parent" | "admin" } = {},
) {
  const type = meta.type ?? "SYSTEM";
  const source = meta.source ?? "system";
  const preference = await tx.notificationPreference.findUnique({
    where: { userId },
    select: {
      inAppEnabled: true,
      emailEnabled: true,
      assignmentAlerts: true,
      resultAlerts: true,
      erasureAlerts: true,
    },
  });
  if (!isEventEnabled(type, preference)) return;

  if (preference?.inAppEnabled !== false) {
    await tx.notification.create({
      data: { userId, type, source, channel: "IN_APP", title, body },
    });
  }

  if (preference?.emailEnabled && isSmtpConfigured()) {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true, status: true } });
    if (user?.email && user.status === "ACTIVE") {
      void sendUserNotificationEmail({ to: user.email, title, body }).catch((err: unknown) => {
        logger.warn("Notification email delivery failed", { error: serializeError(err) });
      });
    }
  }
}
