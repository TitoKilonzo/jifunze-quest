import { Prisma } from "@prisma/client";
import type { ContactMessageInput, ListPaginationQuery } from "@jq/validation";
import type { ContactMessageRecord, PaginationMeta } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { sendContactNotificationEmail } from "../../infrastructure/email/smtp";
import { logger, serializeError } from "../../infrastructure/logging/logger";
import { notFound } from "../../shared/errors";

const CONTACT_RETENTION_DAYS = 90;

/** JQ-710 / JQ-805 / B-02: store public contact messages with a 90-day retention expiry and email alert. */
export async function submitContactMessage(input: ContactMessageInput) {
  const retentionExpiresAt = new Date(Date.now() + CONTACT_RETENTION_DAYS * 86_400_000);
  const created = await prisma.contactMessage.create({
    data: {
      name: input.name,
      phone: input.phone,
      message: input.message,
      retentionExpiresAt,
    },
    select: { id: true, retentionExpiresAt: true },
  });

  void sendContactNotificationEmail({
    name: input.name,
    phone: input.phone,
    message: input.message,
  }).catch((err: unknown) => {
    logger.warn("Contact notification email failed", { error: serializeError(err) });
  });

  return {
    id: created.id,
    retentionExpiresAt: created.retentionExpiresAt.toISOString(),
  };
}

export async function listContactMessages(
  query: Partial<ListPaginationQuery> = {},
): Promise<{ messages: ContactMessageRecord[]; pagination: PaginationMeta }> {
  const now = new Date();
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where: Prisma.ContactMessageWhereInput = {
    retentionExpiresAt: { gt: now },
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" } },
            { phone: { contains: query.q, mode: "insensitive" } },
            { message: { contains: query.q, mode: "insensitive" } },
            { senderRole: { contains: query.q, mode: "insensitive" } },
            { topic: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip,
      take: pageSize,
    }),
  ]);

  return {
    messages: rows.map((r) => ({
      id: r.id,
      name: r.name || r.senderRole || "Visitor",
      phone: r.phone || "—",
      senderRole: r.senderRole,
      topic: r.topic,
      message: r.message,
      status: r.status,
      retentionExpiresAt: r.retentionExpiresAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt?.toISOString() ?? null,
    })),
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function updateContactMessageStatus(
  id: string,
  status: "REVIEWED" | "ARCHIVED",
  actorId: string,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.contactMessage.update({
        where: { id },
        data: { status, reviewedAt: new Date(), reviewedById: actorId },
      });
      await tx.auditLog.create({
        data: { actorId, action: "CONTACT_MESSAGE_STATUS_UPDATED", target: `${id}:${status}` },
      });
      return updated;
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
      throw notFound("Contact message");
    }
    throw err;
  }
}
