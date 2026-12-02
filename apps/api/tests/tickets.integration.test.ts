/**
 * Integration tests for JQ-109 (school-ID learner sign-in), JQ-409 (retake grants keeping history),
 * and JQ-703 (classroom assignments scoped to teacher's classrooms).
 * Requires a live migrated and seeded PostgreSQL database.
 */
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";
import { hashPassword } from "../src/modules/auth/auth.service";

const app = createApp();
const password = process.env.SEED_PASSWORD || "ChangeMe!123";
const run = randomBytes(4).toString("hex");

async function signIn(identifier: string, secret = password) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/sign-in").send({ identifier, password: secret });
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
let admin: Awaited<ReturnType<typeof signIn>>;
let classroomId = "";
let activityId = "";
let learnerId = "";

beforeAll(async () => {
  classroomId = (await prisma.classroom.findFirstOrThrow({ where: { name: "Grade 1 Blue" } })).id;
  const activity = await prisma.activity.findFirstOrThrow({ where: { lesson: { status: "PUBLISHED" } } });
  activityId = activity.id;
  const demoLearner = await prisma.user.findUniqueOrThrow({ where: { email: "learner@jifunze.test" } });
  learnerId = demoLearner.id;

  const teacherRole = await prisma.role.findUniqueOrThrow({ where: { name: "TEACHER" } });
  await prisma.user.create({
    data: {
      email: `tk-other-${run}@jifunze.test`,
      displayName: `Other Teacher ${run}`,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: teacherRole.id } },
    },
  });

  teacher = await signIn("teacher@jifunze.test");
  otherTeacher = await signIn(`tk-other-${run}@jifunze.test`);
  learner = await signIn("learner@jifunze.test");
  admin = await signIn("admin@jifunze.test");
});

afterAll(async () => {
  await prisma.assignment.deleteMany({ where: { title: { startsWith: `Assign ${run}` } } });
  await prisma.retakeGrant.deleteMany({ where: { reason: { startsWith: `Grant ${run}` } } });
  await prisma.user.deleteMany({ where: { schoolIssuedId: `JQ-TST-${run.toUpperCase()}` } });
  await prisma.user.deleteMany({ where: { email: `tk-other-${run}@jifunze.test` } });
  await prisma.$disconnect();
});

describe("JQ-109 learner sign-in without email", () => {
  it("creates a learner with a school-issued ID only and signs in case-insensitively", async () => {
    const schoolIssuedId = `JQ-TST-${run.toUpperCase()}`;
    const tempPass = "TempLearnerPass123!";
    const created = await admin.post("/admin/users", {
      displayName: `No Email Pupil ${run}`,
      schoolIssuedId,
      role: "LEARNER",
      temporaryPassword: tempPass,
    });
    expect(created.status).toBe(201);
    expect(created.body.user.email).toBeNull();
    expect(created.body.user.schoolIssuedId).toBe(schoolIssuedId);

    const agent = request.agent(app);
    const signInRes = await agent
      .post("/api/v1/auth/sign-in")
      .send({ identifier: schoolIssuedId.toLowerCase(), password: tempPass });
    expect(signInRes.status).toBe(200);
    expect(signInRes.body.user.mustChangePassword).toBe(true);
  });
});

describe("JQ-703 classroom assignments", () => {
  it("lets teachers assign only to own classes and exposes due work to enrolled learners", async () => {
    const dueAt = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const createRes = await teacher.post("/teacher/assignments", {
      classroomId,
      activityId,
      title: `Assign ${run}`,
      instructions: "Complete before Friday.",
      dueAt,
    });
    expect(createRes.status).toBe(201);

    const forbiddenRes = await otherTeacher.post("/teacher/assignments", {
      classroomId,
      activityId,
      title: `Assign ${run} Forbidden`,
      dueAt,
    });
    expect(forbiddenRes.status).toBe(404);

    const learnerView = await learner.get("/learner/assignments");
    expect(learnerView.status).toBe(200);
    const mine = learnerView.body.assignments.find((a: { title: string }) => a.title === `Assign ${run}`);
    expect(mine).toBeTruthy();
    expect(mine.status).toMatch(/DUE|COMPLETED/);
  });
});

describe("JQ-409 retake grants preserving attempt history", () => {
  it("lets an assigned teacher grant extra tries without deleting attempts and blocks unassigned teachers", async () => {
    const before = await teacher.get(`/teacher/learners/${learnerId}/retakes`);
    expect(before.status).toBe(200);
    const initialItem = before.body.retakes.find((r: { activityId: string }) => r.activityId === activityId);
    expect(initialItem).toBeTruthy();

    const grantRes = await teacher.post(`/teacher/learners/${learnerId}/retakes`, {
      activityId,
      extraTries: 2,
      reason: `Grant ${run} extra practice`,
    });
    expect(grantRes.status).toBe(201);

    const after = await teacher.get(`/teacher/learners/${learnerId}/retakes`);
    const updatedItem = after.body.retakes.find((r: { activityId: string }) => r.activityId === activityId);
    expect(updatedItem.extraTries).toBe(initialItem.extraTries + 2);
    expect(updatedItem.effectiveMaxAttempts).toBe(initialItem.effectiveMaxAttempts + 2);
    expect(updatedItem.attemptsUsed).toBe(initialItem.attemptsUsed);

    const denied = await otherTeacher.post(`/teacher/learners/${learnerId}/retakes`, {
      activityId,
      extraTries: 1,
      reason: `Grant ${run} denied`,
    });
    expect(denied.status).toBe(404);
  });
});
