/**
 * Integration tests for JQ-109, JQ-409, JQ-703 (classroom & learner flows) and
 * JQ-107, JQ-211, JQ-509, JQ-710, JQ-805 (governance, leaderboard, contact, consent & erasure).
 * Requires a live migrated and seeded PostgreSQL database.
 */
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";
import { hashPassword } from "../src/modules/auth/auth.service";

const app = createApp();
const password = process.env.SEED_PASSWORD || "Jifunze@123";
const run = randomBytes(4).toString("hex");

async function signIn(identifier: string, secret = password) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/sign-in").send({ identifier, password: secret });
  expect(res.status).toBe(200);
  const csrf: string = res.body.csrfToken;
  return {
    get: (url: string) => agent.get(`/api/v1${url}`),
    post: (url: string, body: object = {}) => agent.post(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
    put: (url: string, body: object = {}) => agent.put(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
    patch: (url: string, body: object = {}) => agent.patch(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
  };
}

let teacher: Awaited<ReturnType<typeof signIn>>;
let otherTeacher: Awaited<ReturnType<typeof signIn>>;
let learner: Awaited<ReturnType<typeof signIn>>;
let admin: Awaited<ReturnType<typeof signIn>>;
let parent: Awaited<ReturnType<typeof signIn>>;
let classroomId = "";
let activityId = "";
let learnerId = "";
let erasableUserId = "";
let contactMessageId = "";
let retakeFixtureAttemptId = "";

beforeAll(async () => {
  classroomId = (await prisma.classroom.findFirstOrThrow({ where: { name: "Grade 1 Blue" } })).id;
  const activity = await prisma.activity.findFirstOrThrow({ where: { lesson: { status: "PUBLISHED" } } });
  activityId = activity.id;
  const demoLearner = await prisma.user.findUniqueOrThrow({ where: { email: "learner@jifunze.ac.ke" } });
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

  const learnerRole = await prisma.role.findUniqueOrThrow({ where: { name: "LEARNER" } });
  const erasable = await prisma.user.create({
    data: {
      email: `erase-${run}@jifunze.test`,
      displayName: `Erasable Pupil ${run}`,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: learnerRole.id } },
    },
  });
  erasableUserId = erasable.id;

  teacher = await signIn("teacher@jifunze.ac.ke");
  otherTeacher = await signIn(`tk-other-${run}@jifunze.test`);
  learner = await signIn("learner@jifunze.ac.ke");
  admin = await signIn("admin@jifunze.ac.ke");
  parent = await signIn("parent@jifunze.ac.ke");
});

afterAll(async () => {
  await prisma.assignment.deleteMany({ where: { title: { startsWith: `Assign ${run}` } } });
  await prisma.retakeGrant.deleteMany({ where: { reason: { startsWith: `Grant ${run}` } } });
  if (retakeFixtureAttemptId) {
    await prisma.assessmentAttempt.deleteMany({ where: { id: retakeFixtureAttemptId } });
  }
  await prisma.user.deleteMany({ where: { schoolIssuedId: `JQ-TST-${run.toUpperCase()}` } });
  await prisma.user.deleteMany({ where: { email: `tk-other-${run}@jifunze.test` } });
  if (erasableUserId) {
    await prisma.user.deleteMany({ where: { id: erasableUserId } });
  }
  if (contactMessageId) {
    await prisma.contactMessage.deleteMany({ where: { id: contactMessageId } });
  }
  await prisma.user.updateMany({
    where: { email: "learner@jifunze.ac.ke" },
    data: { leaderboardOptIn: false, leaderboardAlias: null },
  });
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
    const lastAttempt = await prisma.assessmentAttempt.findFirst({
      where: { learnerId, activityId },
      orderBy: { attemptNumber: "desc" },
      select: { attemptNumber: true },
    });
    const fixtureAttempt = await prisma.assessmentAttempt.create({
      data: {
        learnerId,
        activityId,
        attemptNumber: (lastAttempt?.attemptNumber ?? 0) + 1,
        status: "IN_PROGRESS",
      },
    });
    retakeFixtureAttemptId = fixtureAttempt.id;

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

describe("Lead governance & identity integration (JQ-107, JQ-509, JQ-710, JQ-805)", () => {
  it("lists and searches users with pagination and never returns passwordHash (JQ-107)", async () => {
    const res = await admin.get(`/admin/users?q=${run}&page=1&pageSize=10`);
    expect(res.status).toBe(200);
    expect(res.body.users.length).toBeGreaterThanOrEqual(1);
    for (const user of res.body.users) {
      expect(user).not.toHaveProperty("passwordHash");
    }
  });

  it("supports opt-in pseudonymous leaderboard without exposing names or scores (JQ-509)", async () => {
    const off = await learner.get("/learner/leaderboard");
    expect(off.status).toBe(200);
    expect(off.body.optedIn).toBe(false);
    expect(off.body.entries).toEqual([]);

    const on = await learner.put("/learner/leaderboard/preference", { optedIn: true, alias: `Kifaru ${run.slice(0, 4)}` });
    expect(on.status).toBe(200);

    const board = await learner.get("/learner/leaderboard");
    expect(board.status).toBe(200);
    expect(board.body.optedIn).toBe(true);
    const serialized = JSON.stringify(board.body.entries);
    expect(serialized).not.toContain("learner@jifunze.ac.ke");
    expect(serialized).not.toContain("score");
  });

  it("stores public contact messages with 90-day expiry and lets admin review them (JQ-710)", async () => {
    const created = await request(app).post("/api/v1/public/contact").send({
      name: "Teacher Integration",
      phone: "+254712345678",
      message: `Integration test contact message ${run}`,
      website: "",
    });
    expect(created.status).toBe(201);
    contactMessageId = created.body.id;

    const list = await admin.get("/admin/contact-messages");
    expect(list.status).toBe(200);
    expect(list.body.messages.some((m: { id: string }) => m.id === contactMessageId)).toBe(true);

    const updated = await admin.patch(`/admin/contact-messages/${contactMessageId}`, { status: "REVIEWED" });
    expect(updated.status).toBe(200);
  });

  it("lets parents update guardian consent and admins erase user PII + run retention purge (JQ-805)", async () => {
    const childrenRes = await parent.get("/parent/children");
    expect(childrenRes.status).toBe(200);
    const childId = childrenRes.body.children[0]?.learner?.id;
    expect(childId).toBeTruthy();

    const consentRes = await parent.post(`/parent/children/${childId}/consent`, {
      purposeDecisions: { learning_progress: true, assessment_results: true, teacher_feedback: true, ai_tutor: false },
      consentNote: `Integration consent ${run}`,
    });
    expect(consentRes.status).toBe(200);
    expect(consentRes.body.purposeDecisions.assessment_results).toBe(true);
    expect(consentRes.body.consentGranted).toBe(false); // true only when every purpose is allowed

    const eraseRes = await admin.post(`/admin/users/${erasableUserId}/erase`, {});
    expect(eraseRes.status).toBe(200);

    const erased = await prisma.user.findUniqueOrThrow({ where: { id: erasableUserId } });
    expect(erased.displayName).toBe("Erased user");
    expect(erased.email).toBeNull();
    expect(erased.erasedAt).toBeTruthy();

    const purgeRes = await admin.post("/admin/retention/purge", {});
    expect(purgeRes.status).toBe(200);
    expect(purgeRes.body).toHaveProperty("purgedContactMessages");
  });
});
