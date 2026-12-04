import type { ContentReport, Prisma } from "@prisma/client";
import type { z } from "zod";
import type { contentReportModerationSchema, contentReportSchema, ListPaginationQuery } from "@jq/validation";
import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";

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

export async function listContentReports(query: Partial<ListPaginationQuery> = {}) {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where: Prisma.ContentReportWhereInput = query.q
    ? {
        OR: [
          { details: { contains: query.q, mode: "insensitive" } },
          { contentId: { contains: query.q, mode: "insensitive" } },
          { reporter: { displayName: { contains: query.q, mode: "insensitive" } } },
        ],
      }
    : {};

  const [total, reports] = await Promise.all([
    prisma.contentReport.count({ where }),
    prisma.contentReport.findMany({
      where,
      include: { reporter: { select: { id: true, displayName: true } } },
      orderBy: [{ status: "asc" }, { createdAt: "asc" }],
      skip,
      take: pageSize,
    }),
  ]);

  return {
    reports,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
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
