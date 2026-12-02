import type { AssignmentCreateInput } from "@jq/validation";
import type { AssignableActivity, LearnerAssignment, TeacherAssignment } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { notFound } from "../../shared/errors";
import { createUserNotification } from "../notifications/notifications.service";

/** JQ-703: list teacher's classroom assignments and assignable published activities. */
export async function listTeacherAssignments(teacherId: string): Promise<{
  assignments: TeacherAssignment[];
  activities: AssignableActivity[];
}> {
  const classrooms = await prisma.classroom.findMany({
    where: { members: { some: { userId: teacherId, memberType: "TEACHER" } } },
    select: {
      id: true,
      name: true,
      gradeLevel: true,
      members: { where: { memberType: "LEARNER" }, select: { userId: true } },
    },
    orderBy: { name: "asc" },
  });
  if (!classrooms.length) return { assignments: [], activities: [] };

  const classroomIds = classrooms.map((c) => c.id);
  const gradeLevels = [...new Set(classrooms.map((c) => c.gradeLevel))];

  const [rows, publishedActivities] = await Promise.all([
    prisma.assignment.findMany({
      where: { classroomId: { in: classroomIds } },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      include: {
        classroom: { select: { id: true, name: true, gradeLevel: true } },
        activity: { select: { id: true, title: true, lesson: { select: { id: true, title: true } } } },
      },
    }),
    prisma.activity.findMany({
      where: {
        lesson: {
          status: "PUBLISHED",
          outcome: {
            subStrand: {
              strand: {
                learningArea: {
                  grade: { level: { in: gradeLevels }, curriculumVersion: { status: "PUBLISHED" } },
                },
              },
            },
          },
        },
      },
      select: {
        id: true,
        title: true,
        lesson: {
          select: {
            id: true,
            title: true,
            outcome: {
              select: {
                subStrand: {
                  select: {
                    strand: {
                      select: {
                        learningArea: {
                          select: { name: true, grade: { select: { level: true } } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { title: "asc" },
    }),
  ]);

  const learnerIdsByClassroom = new Map(classrooms.map((c) => [c.id, c.members.map((m) => m.userId)]));
  const allLearnerIds = [...new Set(classrooms.flatMap((c) => c.members.map((m) => m.userId)))];
  const activityIds = [...new Set(rows.map((r) => r.activityId))];

  const passedAttempts =
    allLearnerIds.length && activityIds.length
      ? await prisma.assessmentAttempt.findMany({
          where: {
            learnerId: { in: allLearnerIds },
            activityId: { in: activityIds },
            status: "GRADED",
            result: { passed: true },
          },
          select: { learnerId: true, activityId: true },
        })
      : [];
  const passedByActivity = new Map<string, Set<string>>();
  for (const a of passedAttempts) {
    let set = passedByActivity.get(a.activityId);
    if (!set) {
      set = new Set<string>();
      passedByActivity.set(a.activityId, set);
    }
    set.add(a.learnerId);
  }

  return {
    assignments: rows.map((r) => {
      const learnerIds = learnerIdsByClassroom.get(r.classroomId) ?? [];
      const passedSet = passedByActivity.get(r.activityId);
      const completedCount = passedSet ? learnerIds.filter((id) => passedSet.has(id)).length : 0;
      return {
        id: r.id,
        classroomId: r.classroomId,
        classroomName: r.classroom.name,
        gradeLevel: r.classroom.gradeLevel,
        activityId: r.activityId,
        activityTitle: r.activity.title,
        lessonId: r.activity.lesson.id,
        lessonTitle: r.activity.lesson.title,
        title: r.title,
        instructions: r.instructions,
        dueAt: r.dueAt.toISOString(),
        createdAt: r.createdAt.toISOString(),
        completedCount,
        learnerCount: learnerIds.length,
      };
    }),
    activities: publishedActivities.map((a) => ({
      id: a.id,
      title: a.title,
      lessonId: a.lesson.id,
      lessonTitle: a.lesson.title,
      gradeLevel: a.lesson.outcome.subStrand.strand.learningArea.grade.level,
      subjectName: a.lesson.outcome.subStrand.strand.learningArea.name,
    })),
  };
}

/** JQ-703: teacher creates an assignment only for a classroom they teach. */
export async function createAssignment(teacherId: string, input: AssignmentCreateInput) {
  return prisma.$transaction(async (tx) => {
    const classroom = await tx.classroom.findFirst({
      where: {
        id: input.classroomId,
        members: { some: { userId: teacherId, memberType: "TEACHER" } },
      },
      select: {
        id: true,
        name: true,
        gradeLevel: true,
        members: { where: { memberType: "LEARNER" }, select: { userId: true } },
      },
    });
    if (!classroom) throw notFound("Classroom");

    const activity = await tx.activity.findFirst({
      where: {
        id: input.activityId,
        lesson: {
          status: "PUBLISHED",
          outcome: {
            subStrand: {
              strand: {
                learningArea: {
                  grade: { level: classroom.gradeLevel, curriculumVersion: { status: "PUBLISHED" } },
                },
              },
            },
          },
        },
      },
      select: { id: true, title: true },
    });
    if (!activity) throw notFound("Published activity");

    const assignment = await tx.assignment.create({
      data: {
        classroomId: classroom.id,
        activityId: activity.id,
        assignedById: teacherId,
        title: input.title,
        instructions: input.instructions ?? null,
        dueAt: input.dueAt,
      },
    });

    for (const member of classroom.members) {
      await createUserNotification(
        tx,
        member.userId,
        "New classroom assignment",
        `${classroom.name}: "${input.title}" is due ${input.dueAt.toISOString().slice(0, 10)}.`,
      );
    }
    await tx.auditLog.create({
      data: { actorId: teacherId, action: "ASSIGNMENT_CREATED", target: assignment.id },
    });
    return assignment;
  });
}

/** JQ-703: learner views assignments for their enrolled classrooms. */
export async function listLearnerAssignments(learnerId: string): Promise<LearnerAssignment[]> {
  const memberships = await prisma.classroomMember.findMany({
    where: { userId: learnerId, memberType: "LEARNER" },
    select: { classroomId: true },
  });
  if (!memberships.length) return [];

  const assignments = await prisma.assignment.findMany({
    where: { classroomId: { in: memberships.map((m) => m.classroomId) } },
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
    include: {
      classroom: { select: { name: true } },
      activity: { select: { id: true, title: true, lesson: { select: { id: true, title: true } } } },
    },
  });
  if (!assignments.length) return [];

  const activityIds = [...new Set(assignments.map((a) => a.activityId))];
  const attempts = await prisma.assessmentAttempt.findMany({
    where: { learnerId, activityId: { in: activityIds }, status: "GRADED" },
    select: { activityId: true, result: { select: { score: true, passed: true } } },
  });

  const bestByActivity = new Map<string, { bestScore: number | null; passed: boolean }>();
  for (const attempt of attempts) {
    if (!attempt.result) continue;
    const prev = bestByActivity.get(attempt.activityId);
    const bestScore = prev?.bestScore !== null && prev?.bestScore !== undefined
      ? Math.max(prev.bestScore, attempt.result.score)
      : attempt.result.score;
    bestByActivity.set(attempt.activityId, {
      bestScore,
      passed: Boolean(prev?.passed || attempt.result.passed),
    });
  }

  const now = new Date();
  return assignments.map((a) => {
    const perf = bestByActivity.get(a.activityId);
    const status = perf?.passed ? "COMPLETED" : a.dueAt < now ? "OVERDUE" : "DUE";
    return {
      id: a.id,
      classroomName: a.classroom.name,
      title: a.title,
      instructions: a.instructions,
      dueAt: a.dueAt.toISOString(),
      activityId: a.activityId,
      activityTitle: a.activity.title,
      lessonId: a.activity.lesson.id,
      lessonTitle: a.activity.lesson.title,
      status,
      bestScore: perf?.bestScore ?? null,
    };
  });
}
