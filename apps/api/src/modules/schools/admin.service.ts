import type { Prisma } from "@prisma/client";
import type { ClassroomCreateInput, ClassroomEnrollmentInput, ListPaginationQuery, SchoolCreateInput } from "@jq/validation";
import { prisma } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";
import { createUserNotification } from "../notifications/notifications.service";

export async function listSchools(query: Partial<ListPaginationQuery> = {}) {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  const skip = (page - 1) * pageSize;

  const where: Prisma.SchoolWhereInput = query.q
    ? {
        OR: [
          { name: { contains: query.q, mode: "insensitive" } },
          { code: { contains: query.q, mode: "insensitive" } },
        ],
      }
    : {};

  const [total, schools] = await Promise.all([
    prisma.school.count({ where }),
    prisma.school.findMany({
      where,
      include: {
        classrooms: {
          orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
          include: {
            members: {
              orderBy: { memberType: "asc" },
              select: { memberType: true, user: { select: { id: true, displayName: true } } },
            },
          },
        },
      },
      orderBy: { name: "asc" },
      skip,
      take: pageSize,
    }),
  ]);

  return {
    schools,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

export async function createSchool(input: SchoolCreateInput, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const school = await tx.school.create({ data: input });
    await tx.auditLog.create({ data: { actorId, action: "SCHOOL_CREATED", target: school.id } });
    return school;
  });
}

export async function createClassroom(schoolId: string, input: ClassroomCreateInput, actorId: string) {
  return prisma.$transaction(async (tx) => {
    if (!(await tx.school.findUnique({ where: { id: schoolId }, select: { id: true } }))) {
      throw notFound("School");
    }
    const classroom = await tx.classroom.create({ data: { ...input, schoolId } });
    await tx.auditLog.create({ data: { actorId, action: "CLASSROOM_CREATED", target: classroom.id } });
    return classroom;
  });
}

export async function enrollClassroomMember(classroomId: string, input: ClassroomEnrollmentInput, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const classroom = await tx.classroom.findUnique({
      where: { id: classroomId },
      select: { id: true, schoolId: true, name: true },
    });
    if (!classroom) throw notFound("Classroom");

    const user = await tx.user.findUnique({
      where: input.email ? { email: input.email } : { schoolIssuedId: input.schoolIssuedId },
      select: {
        id: true,
        displayName: true,
        status: true,
        roles: { select: { role: { select: { name: true } } } },
      },
    });
    if (!user || user.status !== "ACTIVE") throw notFound("Active user");
    if (!user.roles.some(({ role }) => role.name === input.memberType)) {
      throw new AppError(400, "INVALID_MEMBER_ROLE", "The user does not have the selected account role");
    }

    const existingMembership = await tx.schoolMembership.findUnique({
      where: { userId_schoolId: { userId: user.id, schoolId: classroom.schoolId } },
      select: { membershipType: true },
    });
    if (existingMembership && existingMembership.membershipType !== input.memberType) {
      throw new AppError(
        409,
        "MEMBERSHIP_TYPE_CONFLICT",
        "The user already has a different membership type in this school",
      );
    }

    await tx.schoolMembership.upsert({
      where: { userId_schoolId: { userId: user.id, schoolId: classroom.schoolId } },
      create: { userId: user.id, schoolId: classroom.schoolId, membershipType: input.memberType },
      update: {},
    });
    await tx.classroomMember.create({
      data: { userId: user.id, classroomId, memberType: input.memberType },
    });
    await createUserNotification(
      tx,
      user.id,
      "Classroom enrollment",
      `You have been enrolled in ${classroom.name}.`,
      { type: "CLASSROOM", source: "admin" },
    );
    await tx.auditLog.create({
      data: { actorId, action: "CLASSROOM_MEMBER_ENROLLED", target: `${classroomId}:${user.id}` },
    });
    return { id: user.id, displayName: user.displayName, memberType: input.memberType };
  });
}

export async function removeClassroomMember(classroomId: string, userId: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const member = await tx.classroomMember.findUnique({
      where: { classroomId_userId: { classroomId, userId } },
      select: { classroomId: true, userId: true, classroom: { select: { schoolId: true } } },
    });
    if (!member) throw notFound("Classroom member");
    await tx.classroomMember.delete({ where: { classroomId_userId: { classroomId, userId } } });
    const remaining = await tx.classroomMember.findFirst({
      where: { userId, classroom: { schoolId: member.classroom.schoolId } },
      select: { userId: true },
    });
    if (!remaining) {
      await tx.schoolMembership.deleteMany({
        where: { userId, schoolId: member.classroom.schoolId },
      });
    }
    await tx.auditLog.create({
      data: { actorId, action: "CLASSROOM_MEMBER_REMOVED", target: `${classroomId}:${userId}` },
    });
  });
}
