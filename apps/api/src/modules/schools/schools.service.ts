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

export function guardianChildren(guardianId: string) {
  return prisma.guardianRelationship.findMany({
    where: { guardianId },
    select: { relationship: true, learner: { select: { id: true, displayName: true } } },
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
