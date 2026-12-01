import type { ContentReport, Prisma } from "@prisma/client";
import type { z } from "zod";
import type { contentReportModerationSchema, contentReportSchema } from "@jq/validation";
import { prisma } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";

type NewReport = z.infer<typeof contentReportSchema>;
type Moderation = z.infer<typeof contentReportModerationSchema>;

async function assertReportableContent(type: NewReport["contentType"], id: string) {
  const found =
    type === "LESSON"
      ? await prisma.lesson.findFirst({ where: { id, status: "PUBLISHED" }, select: { id: true } })
      : type === "ACTIVITY"
        ? await prisma.activity.findFirst({
            where: { id, lesson: { status: "PUBLISHED" } },
            select: { id: true },
          })
        : await prisma.question.findFirst({
            where: { id, activity: { lesson: { status: "PUBLISHED" } } },
            select: { id: true },
          });
  if (!found) throw notFound("Published content");
}

export async function createContentReport(reporterId: string, input: NewReport) {
  await assertReportableContent(input.contentType, input.contentId);
  return prisma.contentReport.create({
    data: { reporterId, ...input },
    select: { id: true, status: true, createdAt: true },
  });
}

export function listContentReports() {
  return prisma.contentReport.findMany({
    include: { reporter: { select: { id: true, displayName: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    take: 100,
  });
}

export async function moderateContentReport(
  reportId: string,
  moderatorId: string,
  input: Moderation,
): Promise<ContentReport> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (!(await tx.contentReport.findUnique({ where: { id: reportId }, select: { id: true } }))) {
      throw notFound("Content report");
    }
    const report = await tx.contentReport.update({
      where: { id: reportId },
      data: {
        status: input.status,
        moderationNote: input.moderationNote,
        moderatedById: moderatorId,
        moderatedAt: new Date(),
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: moderatorId,
        action: `CONTENT_REPORT_${input.status}`,
        target: report.id,
      },
    });
    return report;
  });
}
