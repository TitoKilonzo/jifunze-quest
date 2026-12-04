import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";
import { hashPassword } from "../src/modules/auth/auth.service";

const app = createApp();
const password = process.env.SEED_PASSWORD || "Jifunze@123";
const run = randomBytes(4).toString("hex");

async function signIn(email: string) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/sign-in").send({ email, password });
  expect(res.status).toBe(200);
  const csrf: string = res.body.csrfToken;
  return {
    get: (url: string) => agent.get(`/api/v1${url}`),
    post: (url: string, body: object = {}) => agent.post(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
  };
}

let teacher: Awaited<ReturnType<typeof signIn>>;
let otherTeacher: Awaited<ReturnType<typeof signIn>>;
let learner: Awaited<ReturnType<typeof signIn>>;
let classroomId = "";
let activityId = "";
let quizId = "";
let correctResponses: { questionId: string; answer: object }[] = [];

beforeAll(async () => {
  const classroom = await prisma.classroom.findFirstOrThrow({
    where: { members: { some: { user: { email: "teacher@jifunze.ac.ke" }, memberType: "TEACHER" } } },
    select: { id: true, gradeLevel: true },
  });
  classroomId = classroom.id;
  const activity = await prisma.activity.findFirstOrThrow({
    where: {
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
    include: { questions: { orderBy: { position: "asc" }, include: { options: true } } },
  });
  activityId = activity.id;
  correctResponses = activity.questions.map((question) => {
    const answerKey = question.answerKey as Record<string, unknown>;
    if (question.questionType === "MATCHING") {
      return { questionId: question.id, answer: { pairs: answerKey.pairs as Record<string, string> } };
    }
    if (question.questionType === "ORDERING") {
      return { questionId: question.id, answer: { order: answerKey.order as string[] } };
    }
    return { questionId: question.id, answer: { choice: answerKey.correct as string } };
  });

  const role = await prisma.role.findUniqueOrThrow({ where: { name: "TEACHER" } });
  await prisma.user.create({
    data: {
      email: `live-quiz-other-${run}@jifunze.test`,
      displayName: `Other Teacher ${run}`,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: role.id } },
    },
  });
  teacher = await signIn("teacher@jifunze.ac.ke");
  otherTeacher = await signIn(`live-quiz-other-${run}@jifunze.test`);
  learner = await signIn("learner@jifunze.ac.ke");
});

afterAll(async () => {
  if (quizId) {
    await prisma.auditLog.deleteMany({ where: { target: quizId } });
    await prisma.liveQuiz.deleteMany({ where: { id: quizId } });
  }
  await prisma.user.deleteMany({ where: { email: `live-quiz-other-${run}@jifunze.test` } });
});

describe("live classroom quiz", () => {
  it("supports a private classroom lobby, server scoring, duplicate protection, and final pseudonymous results", async () => {
    const created = await teacher.post("/teacher/live-quizzes", { classroomId, activityId });
    expect(created.status).toBe(201);
    quizId = created.body.quiz.id;

    const listed = await learner.get("/learner/live-quizzes");
    const lobby = listed.body.quizzes.find((quiz: { id: string }) => quiz.id === quizId);
    expect(lobby).toMatchObject({ status: "LOBBY", joined: false });

    expect((await learner.get(`/learner/live-quizzes/${quizId}`)).status).toBe(404);
    expect((await otherTeacher.get(`/teacher/live-quizzes/${quizId}`)).status).toBe(404);
    expect((await learner.post(`/learner/live-quizzes/${quizId}/join`)).status).toBe(200);
    expect((await teacher.post(`/teacher/live-quizzes/${quizId}/start`)).status).toBe(200);

    const active = await learner.get(`/learner/live-quizzes/${quizId}`);
    expect(active.status).toBe(200);
    expect(active.body.quiz.status).toBe("ACTIVE");
    expect(active.body.quiz.questions).toHaveLength(correctResponses.length);
    expect(active.body.quiz.questions.every((question: object) => !("answerKey" in question))).toBe(true);

    const submit = () => learner.post(`/learner/live-quizzes/${quizId}/submit`, { responses: correctResponses });
    expect((await submit()).body).toMatchObject({ score: 100, duplicate: false });
    expect((await submit()).body).toMatchObject({ score: 100, duplicate: true });
    expect((await teacher.post(`/teacher/live-quizzes/${quizId}/finish`)).status).toBe(200);

    const final = await learner.get(`/learner/live-quizzes/${quizId}`);
    expect(final.body.quiz).toMatchObject({ status: "FINISHED", ownScore: 100 });
    expect(final.body.quiz.leaderboard).toEqual([expect.objectContaining({ rank: 1, player: "Player 1", score: 100 })]);
  });
});
