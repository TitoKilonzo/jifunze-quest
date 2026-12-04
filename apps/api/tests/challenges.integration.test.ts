/**
 * JQ-508 against a real, migrated and seeded PostgreSQL (same setup as journey.test.ts).
 * Covers: success, bad input, wrong role, and another teacher's classroom.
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
const day = 86_400_000;
const body = () => ({
  classroomId,
  title: `Challenge ${run}`,
  description: "Pass one activity.",
  criteria: { type: "passed_activities", count: 1 },
  rewardXp: 5,
  startsAt: new Date(Date.now() - day).toISOString(),
  endsAt: new Date(Date.now() + 6 * day).toISOString(),
});

beforeAll(async () => {
  classroomId = (await prisma.classroom.findFirstOrThrow({ where: { name: "Grade 1 Blue" } })).id;
  const role = await prisma.role.findUniqueOrThrow({ where: { name: "TEACHER" } });
  await prisma.user.create({
    data: {
      email: `ch-t-${run}@jifunze.test`,
      displayName: `Other Teacher ${run}`,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: role.id } },
    },
  }); // teaches no classroom
  teacher = await signIn("teacher@jifunze.ac.ke");
  otherTeacher = await signIn(`ch-t-${run}@jifunze.test`);
  learner = await signIn("learner@jifunze.ac.ke");
});

// Remove what this file created, so a leftover active challenge cannot pay XP in other test files.
afterAll(async () => {
  const mine = { title: `Challenge ${run}` };
  await prisma.challengeCompletion.deleteMany({ where: { challenge: mine } });
  await prisma.challenge.deleteMany({ where: mine });
  await prisma.xpTransaction.deleteMany({
    where: { sourceType: "CHALLENGE", learner: { email: "learner@jifunze.ac.ke" } },
  });
});

describe("classroom challenges (JQ-508)", () => {
  let challengeId = "";
  it("lets a teacher set a challenge for their own classroom", async () => {
    const res = await teacher.post("/teacher/challenges", body());
    expect(res.status).toBe(201);
    challengeId = res.body.challenge.id;
  });
  it("rejects bad input", async () => {
    const endBeforeStart = { ...body(), endsAt: new Date(Date.now() - 5 * day).toISOString() };
    expect((await teacher.post("/teacher/challenges", endBeforeStart)).status).toBe(400);
    expect((await teacher.post("/teacher/challenges", { ...body(), rewardXp: 1000 })).status).toBe(400);
  });
  it("answers 404 for a classroom the teacher does not teach", async () => {
    expect((await otherTeacher.post("/teacher/challenges", body())).status).toBe(404);
    expect((await otherTeacher.get(`/teacher/classrooms/${classroomId}/challenges`)).status).toBe(404);
    expect((await otherTeacher.get(`/teacher/challenges/${challengeId}/results`)).status).toBe(404);
  });
  it("keeps learners out of teacher routes", async () => {
    expect((await learner.post("/teacher/challenges", body())).status).toBe(403);
  });
  it("shows the challenge to a learner in that class, with progress calculated by the server", async () => {
    const res = await learner.get("/learner/challenges");
    expect(res.status).toBe(200);
    const mine = res.body.challenges.find((c: { id: string }) => c.id === challengeId);
    expect(mine).toBeTruthy();
    expect(mine.progress.target).toBe(1);
    expect(mine.state).toBe("ACTIVE");
  });
  it("lists results for the teacher of that class", async () => {
    const res = await teacher.get(`/teacher/challenges/${challengeId}/results`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.learners)).toBe(true);
  });
});
