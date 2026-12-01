import type { Prisma } from "@prisma/client";
import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";

export async function listNotifications(userId: string) {
  const [notifications, unreadCount, preference] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
    prisma.notificationPreference.findUnique({ where: { userId } }),
  ]);
  return { notifications, unreadCount, inAppEnabled: preference?.inAppEnabled ?? true };
}

export async function setNotificationPreference(userId: string, inAppEnabled: boolean) {
  return prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId, inAppEnabled },
    update: { inAppEnabled },
  });
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { readAt: new Date() },
  });
  if (!result.count) throw notFound("Notification");
}

export async function createUserNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  title: string,
  body: string,
) {
  const preference = await tx.notificationPreference.findUnique({
    where: { userId },
    select: { inAppEnabled: true },
  });
  if (preference?.inAppEnabled === false) return;
  await tx.notification.create({ data: { userId, title, body } });
}
