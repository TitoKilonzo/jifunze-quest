import { Prisma } from "@prisma/client";
import type { ContactMessageInput } from "@jq/validation";
import type { ContactMessageRecord } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";

const CONTACT_RETENTION_DAYS = 90;

/** JQ-710 / JQ-805: store public contact messages with a 90-day retention expiry. */
export async function submitContactMessage(input: ContactMessageInput) {
  const retentionExpiresAt = new Date(Date.now() + CONTACT_RETENTION_DAYS * 86_400_000);
  const created = await prisma.contactMessage.create({
    data: {
      senderRole: input.senderRole,
      topic: input.topic,
      message: input.message,
      retentionExpiresAt,
    },
    select: { id: true, retentionExpiresAt: true },
  });
  return {
    id: created.id,
    retentionExpiresAt: created.retentionExpiresAt.toISOString(),
  };
}

export async function listContactMessages(): Promise<ContactMessageRecord[]> {
  const now = new Date();
  const rows = await prisma.contactMessage.findMany({
    where: { retentionExpiresAt: { gt: now } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
  return rows.map((r) => ({
    id: r.id,
    senderRole: r.senderRole,
    topic: r.topic,
    message: r.message,
    status: r.status,
    retentionExpiresAt: r.retentionExpiresAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
    reviewedAt: r.reviewedAt?.toISOString() ?? null,
  }));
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
