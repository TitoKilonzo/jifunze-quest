import type { LiveQuizCreateInput, SubmittedResponse } from "@jq/validation";
import type { LiveQuizLeaderboardEntry, LiveQuizSnapshot, TeacherLiveQuizListItem } from "@jq/shared-types";
import { prisma, type Tx } from "../../infrastructure/database/prisma";
import { AppError, notFound } from "../../shared/errors";
import { mediaView } from "../learning/learning.service";
import { scoreActivity, type Answer } from "../assessments/scoring";
import { requireLearnerPurpose, requireLearnersPurpose } from "../schools/consent-policy";

const lockQuiz = (tx: Tx, quizId: string) => tx.$queryRaw`SELECT id FROM live_quizzes WHERE id = ${quizId} FOR UPDATE`;

async function assertTeachesClassroom(teacherId: string, classroomId: string) {
  const member = await prisma.classroomMember.findFirst({
    where: { classroomId, userId: teacherId, memberType: "TEACHER" },
    select: { classroomId: true },
  });
  if (!member) throw notFound("Classroom");
}

async function loadQuestions(activityId: string) {
  const rows = await prisma.question.findMany({
    where: { activityId },
    orderBy: { position: "asc" },
    select: {
      id: true,
      questionType: true,
      content: true,
      options: { orderBy: { position: "asc" }, select: { key: true, side: true, content: true } },
      mediaAsset: {
        select: {
          mediaType: true,
          contentType: true,
          altText: true,
          transcript: true,
          objectKey: true,
          status: true,
        },
      },
    },
  });
  return Promise.all(
    rows.map(async ({ mediaAsset, ...question }) => ({
      ...question,
      media: mediaAsset ? await mediaView(mediaAsset) : null,
    })),
  );
}

async function leaderboard(
  participants: { learnerId: string; joinedAt: Date; score: number | null; submittedAt: Date | null }[],
): Promise<LiveQuizLeaderboardEntry[]> {
  return participants
    .flatMap((participant, index) =>
      participant.score !== null && participant.submittedAt !== null
        ? [
            {
              participant: { ...participant, score: participant.score, submittedAt: participant.submittedAt },
              player: `Player ${index + 1}`,
            },
          ]
        : [],
    )
    .sort(
      (a, b) =>
        b.participant.score - a.participant.score ||
        a.participant.submittedAt.getTime() - b.participant.submittedAt.getTime(),
    )
    .map((entry, index) => ({
      rank: index + 1,
      player: entry.player,
      score: entry.participant.score,
      submittedAt: entry.participant.submittedAt.toISOString(),
    }));
}

export async function createLiveQuiz(teacherId: string, input: LiveQuizCreateInput) {
  const classroom = await prisma.classroom.findFirst({
    where: {
      id: input.classroomId,
      members: { some: { userId: teacherId, memberType: "TEACHER" } },
    },
    select: { id: true, gradeLevel: true },
  });
  if (!classroom) throw notFound("Classroom");
  const activity = await prisma.activity.findFirst({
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
    select: { id: true, _count: { select: { questions: true } } },
  });
  if (!activity) throw notFound("Published activity");
  if (activity._count.questions > 100) {
    throw new AppError(400, "LIVE_QUIZ_TOO_LARGE", "Live games support up to 100 questions");
  }

  return prisma.$transaction(async (tx) => {
    const quiz = await tx.liveQuiz.create({
      data: { classroomId: classroom.id, activityId: activity.id, createdById: teacherId },
      select: { id: true, status: true },
    });
    await tx.auditLog.create({ data: { actorId: teacherId, action: "LIVE_QUIZ_CREATED", target: quiz.id } });
    return quiz;
  });
}

export async function listTeacherLiveQuizzes(teacherId: string): Promise<TeacherLiveQuizListItem[]> {
  const classrooms = await prisma.classroom.findMany({
    where: { members: { some: { userId: teacherId, memberType: "TEACHER" } } },
    select: { id: true },
  });
  if (!classrooms.length) return [];
  const quizzes = await prisma.liveQuiz.findMany({
    where: {
      classroomId: { in: classrooms.map((classroom) => classroom.id) },
      OR: [
        { status: { in: ["LOBBY", "ACTIVE"] } },
        { status: "FINISHED", createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      classroom: { select: { name: true } },
      activity: { select: { title: true } },
    },
  });
  const participants = quizzes.length
    ? await prisma.liveQuizParticipant.findMany({
        where: { quizId: { in: quizzes.map((quiz) => quiz.id) } },
        select: { quizId: true, learnerId: true },
      })
    : [];
  const eligible = await requireLearnersPurpose(
    participants.map((participant) => participant.learnerId),
    "teacher_feedback",
  );
  const eligibleResults = await requireLearnersPurpose([...eligible], "assessment_results");
  const allowedLearners = new Set([...eligible].filter((learnerId) => eligibleResults.has(learnerId)));
  const participantCount = new Map<string, number>();
  for (const participant of participants) {
    if (allowedLearners.has(participant.learnerId)) {
      participantCount.set(participant.quizId, (participantCount.get(participant.quizId) ?? 0) + 1);
    }
  }
  return quizzes.map((quiz) => ({
    id: quiz.id,
    classroomName: quiz.classroom.name,
    activityTitle: quiz.activity.title,
    status: quiz.status,
    participantCount: participantCount.get(quiz.id) ?? 0,
    joined: false,
    createdAt: quiz.createdAt.toISOString(),
  }));
}

async function getTeacherQuiz(teacherId: string, quizId: string) {
  const quiz = await prisma.liveQuiz.findUnique({
    where: { id: quizId },
    include: {
      classroom: { select: { id: true, name: true } },
      activity: { select: { title: true } },
      participants: {
        orderBy: [{ joinedAt: "asc" }, { learnerId: "asc" }],
        select: { learnerId: true, joinedAt: true, submittedAt: true, score: true },
      },
    },
  });
  if (!quiz) throw notFound("Live quiz");
  await assertTeachesClassroom(teacherId, quiz.classroom.id);
  const [feedbackAllowed, resultsAllowed] = await Promise.all([
    requireLearnersPurpose(
      quiz.participants.map((participant) => participant.learnerId),
      "teacher_feedback",
    ),
    requireLearnersPurpose(
      quiz.participants.map((participant) => participant.learnerId),
      "assessment_results",
    ),
  ]);
  const visibleParticipants = quiz.participants.filter(
    (participant) => feedbackAllowed.has(participant.learnerId) && resultsAllowed.has(participant.learnerId),
  );
  const submittedCount = visibleParticipants.filter((participant) => participant.submittedAt !== null).length;
  return {
    id: quiz.id,
    classroomName: quiz.classroom.name,
    activityTitle: quiz.activity.title,
    status: quiz.status,
    participantCount: visibleParticipants.length,
    submittedCount,
    ownScore: null,
    ownSubmittedAt: null,
    ...(quiz.status === "FINISHED" ? { leaderboard: await leaderboard(visibleParticipants) } : {}),
  } satisfies LiveQuizSnapshot;
}

export async function getTeacherLiveQuiz(teacherId: string, quizId: string) {
  return getTeacherQuiz(teacherId, quizId);
}

export async function startLiveQuiz(teacherId: string, quizId: string) {
  const quiz = await prisma.liveQuiz.findUnique({
    where: { id: quizId },
    select: { classroomId: true },
  });
  if (!quiz) throw notFound("Live quiz");
  await assertTeachesClassroom(teacherId, quiz.classroomId);
  const participantIds = (
    await prisma.liveQuizParticipant.findMany({ where: { quizId }, select: { learnerId: true } })
  ).map((participant) => participant.learnerId);
  const eligible = await requireLearnersPurpose(participantIds, "assessment_results");
  if (!eligible.size) throw new AppError(409, "NO_PLAYERS", "At least one learner must have consent to join.");
  return prisma.$transaction(async (tx) => {
    await lockQuiz(tx, quizId);
    const quiz = await tx.liveQuiz.findUnique({ where: { id: quizId }, select: { classroomId: true, status: true } });
    if (!quiz) throw notFound("Live quiz");
    const teacher = await tx.classroomMember.findFirst({
      where: { classroomId: quiz.classroomId, userId: teacherId, memberType: "TEACHER" },
      select: { classroomId: true },
    });
    if (!teacher) throw notFound("Live quiz");
    if (quiz.status === "ACTIVE") return { status: quiz.status };
    if (quiz.status !== "LOBBY") throw new AppError(409, "BAD_STATE", "This game has already finished");
    const participants = await tx.liveQuizParticipant.count({ where: { quizId } });
    if (!participants) throw new AppError(409, "NO_PLAYERS", "At least one learner must join before starting");
    await tx.liveQuiz.update({ where: { id: quizId }, data: { status: "ACTIVE", startedAt: new Date() } });
    await tx.auditLog.create({ data: { actorId: teacherId, action: "LIVE_QUIZ_STARTED", target: quizId } });
    return { status: "ACTIVE" as const };
  });
}

export async function finishLiveQuiz(teacherId: string, quizId: string) {
  return prisma.$transaction(async (tx) => {
    await lockQuiz(tx, quizId);
    const quiz = await tx.liveQuiz.findUnique({ where: { id: quizId }, select: { classroomId: true, status: true } });
    if (!quiz) throw notFound("Live quiz");
    const teacher = await tx.classroomMember.findFirst({
      where: { classroomId: quiz.classroomId, userId: teacherId, memberType: "TEACHER" },
      select: { classroomId: true },
    });
    if (!teacher) throw notFound("Live quiz");
    if (quiz.status === "FINISHED") return { status: quiz.status };
    await tx.liveQuiz.update({ where: { id: quizId }, data: { status: "FINISHED", endedAt: new Date() } });
    await tx.auditLog.create({ data: { actorId: teacherId, action: "LIVE_QUIZ_FINISHED", target: quizId } });
    return { status: "FINISHED" as const };
  });
}

export async function listLearnerLiveQuizzes(learnerId: string) {
  await requireLearnerPurpose(learnerId, "assessment_results");
  const classrooms = await prisma.classroomMember.findMany({
    where: { userId: learnerId, memberType: "LEARNER" },
    select: { classroomId: true },
  });
  if (!classrooms.length) return { quizzes: [] };
  const quizzes = await prisma.liveQuiz.findMany({
    where: {
      classroomId: { in: classrooms.map((classroom) => classroom.classroomId) },
      OR: [
        { status: { in: ["LOBBY", "ACTIVE"] } },
        {
          status: "FINISHED",
          createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) },
          participants: { some: { learnerId } },
        },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      classroom: { select: { name: true } },
      activity: { select: { title: true } },
      participants: { where: { learnerId }, select: { learnerId: true } },
    },
  });
  const participants = quizzes.length
    ? await prisma.liveQuizParticipant.findMany({
        where: { quizId: { in: quizzes.map((quiz) => quiz.id) } },
        select: { quizId: true, learnerId: true },
      })
    : [];
  const eligible = await requireLearnersPurpose(
    participants.map((participant) => participant.learnerId),
    "assessment_results",
  );
  const participantCount = new Map<string, number>();
  for (const participant of participants) {
    if (eligible.has(participant.learnerId)) {
      participantCount.set(participant.quizId, (participantCount.get(participant.quizId) ?? 0) + 1);
    }
  }
  return {
    quizzes: quizzes.map((quiz) => ({
      id: quiz.id,
      classroomName: quiz.classroom.name,
      activityTitle: quiz.activity.title,
      status: quiz.status,
      participantCount: participantCount.get(quiz.id) ?? 0,
      joined: quiz.participants.length > 0,
    })),
  };
}

export async function joinLiveQuiz(learnerId: string, quizId: string) {
  await requireLearnerPurpose(learnerId, "assessment_results");
  return prisma.$transaction(async (tx) => {
    await lockQuiz(tx, quizId);
    const quiz = await tx.liveQuiz.findUnique({ where: { id: quizId }, select: { classroomId: true, status: true } });
    if (!quiz) throw notFound("Live quiz");
    const member = await tx.classroomMember.findFirst({
      where: { classroomId: quiz.classroomId, userId: learnerId, memberType: "LEARNER" },
      select: { classroomId: true },
    });
    if (!member) throw notFound("Live quiz");
    if (quiz.status !== "LOBBY") throw new AppError(409, "BAD_STATE", "This game is no longer accepting players");
    await tx.liveQuizParticipant.createMany({ data: [{ quizId, learnerId }], skipDuplicates: true });
    return { joined: true };
  });
}

async function getLearnerQuiz(learnerId: string, quizId: string) {
  const quiz = await prisma.liveQuiz.findUnique({
    where: { id: quizId },
    include: {
      classroom: { select: { id: true, name: true } },
      activity: { select: { id: true, title: true } },
      participants: {
        orderBy: [{ joinedAt: "asc" }, { learnerId: "asc" }],
        select: { learnerId: true, joinedAt: true, submittedAt: true, score: true },
      },
    },
  });
  if (!quiz) throw notFound("Live quiz");
  const member = await prisma.classroomMember.findFirst({
    where: { classroomId: quiz.classroom.id, userId: learnerId, memberType: "LEARNER" },
    select: { classroomId: true },
  });
  const own = quiz.participants.find((participant) => participant.learnerId === learnerId);
  if (!member || !own) throw notFound("Live quiz");
  const eligible = await requireLearnersPurpose(
    quiz.participants.map((participant) => participant.learnerId),
    "assessment_results",
  );
  const visibleParticipants = quiz.participants.filter((participant) => eligible.has(participant.learnerId));
  const submittedCount = visibleParticipants.filter((participant) => participant.submittedAt !== null).length;
  return {
    id: quiz.id,
    classroomName: quiz.classroom.name,
    activityTitle: quiz.activity.title,
    status: quiz.status,
    participantCount: visibleParticipants.length,
    submittedCount,
    ownScore: own.score,
    ownSubmittedAt: own.submittedAt?.toISOString() ?? null,
    ...(quiz.status === "ACTIVE" && !own.submittedAt ? { questions: await loadQuestions(quiz.activity.id) } : {}),
    ...(quiz.status === "FINISHED" ? { leaderboard: await leaderboard(visibleParticipants) } : {}),
  } satisfies LiveQuizSnapshot;
}

export async function getLearnerLiveQuiz(learnerId: string, quizId: string) {
  await requireLearnerPurpose(learnerId, "assessment_results");
  return getLearnerQuiz(learnerId, quizId);
}

export async function submitLiveQuiz(learnerId: string, quizId: string, responses: SubmittedResponse[]) {
  await requireLearnerPurpose(learnerId, "assessment_results");
  return prisma.$transaction(async (tx) => {
    await lockQuiz(tx, quizId);
    const quiz = await tx.liveQuiz.findUnique({
      where: { id: quizId },
      include: { activity: { include: { questions: { include: { options: true }, orderBy: { position: "asc" } } } } },
    });
    if (!quiz) throw notFound("Live quiz");
    const member = await tx.classroomMember.findFirst({
      where: { classroomId: quiz.classroomId, userId: learnerId, memberType: "LEARNER" },
      select: { classroomId: true },
    });
    const participant = await tx.liveQuizParticipant.findUnique({
      where: { quizId_learnerId: { quizId, learnerId } },
    });
    if (!member || !participant) throw notFound("Live quiz");
    if (participant.submittedAt) return { score: participant.score, duplicate: true };
    if (quiz.status !== "ACTIVE") throw new AppError(409, "BAD_STATE", "This game is not accepting answers");

    const answers = new Map<string, Answer>(responses.map((response) => [response.questionId, response.answer]));
    const { score } = scoreActivity(quiz.activity.questions, answers);
    const submittedAt = new Date();
    const saved = await tx.liveQuizParticipant.updateMany({
      where: { quizId, learnerId, submittedAt: null },
      data: { score, submittedAt },
    });
    if (!saved.count) {
      const current = await tx.liveQuizParticipant.findUniqueOrThrow({
        where: { quizId_learnerId: { quizId, learnerId } },
      });
      return { score: current.score, duplicate: true };
    }
    return { score, duplicate: false };
  });
}
