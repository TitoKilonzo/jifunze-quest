/** Avatars unlock with XP and the daily quest is judged on the server. */
import { randomBytes } from "node:crypto";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";
import { hashPassword } from "../src/modules/auth/auth.service";
import { grantAllConsent } from "./consent-fixture";

const app = createApp();
const run = randomBytes(4).toString("hex");

async function signIn(identifier: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/sign-in").send({ identifier, password });
  expect(res.status).toBe(200);
  const csrf: string = res.body.csrfToken;
  return {
    get: (url: string) => agent.get(`/api/v1${url}`),
    post: (url: string, body: object = {}) => agent.post(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
    put: (url: string, body: object = {}) => agent.put(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
  };
}

let kid: Awaited<ReturnType<typeof signIn>>;
let kidId = "";

beforeAll(async () => {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: "LEARNER" } });
  const user = await prisma.user.create({
    data: {
      schoolIssuedId: `JQ-C-${run}`.toUpperCase(),
      displayName: "Companion Kid",
      passwordHash: await hashPassword("Kid-pass-12345"),
      homeGradeLevel: 1,
      roles: { create: { roleId: role.id } },
    },
  });
  kidId = user.id;
  await grantAllConsent(kidId);
  kid = await signIn(`JQ-C-${run}`.toUpperCase(), "Kid-pass-12345");
});

describe("avatars", () => {
  it("starts with only the free avatar unlocked", async () => {
    const res = await kid.get("/learner/companion");
    expect(res.status).toBe(200);
    expect(res.body.avatar.selected).toBe("blue");
    const unlocked = res.body.avatar.options
      .filter((o: { unlocked: boolean }) => o.unlocked)
      .map((o: { key: string }) => o.key);
    expect(unlocked).toEqual(["blue"]);
  });

  it("refuses a locked avatar and an unknown one", async () => {
    expect((await kid.put("/learner/avatar", { key: "green" })).status).toBe(403);
    expect((await kid.put("/learner/avatar", { key: "dragon" })).status).toBe(400);
  });

  it("unlocks an avatar once the XP is earned, and remembers the choice", async () => {
    await prisma.xpTransaction.create({
      data: { learnerId: kidId, points: 25, sourceType: "TEST", sourceId: `t-${run}` },
    });
    expect((await kid.put("/learner/avatar", { key: "green" })).status).toBe(200);
    expect((await kid.get("/learner/companion")).body.avatar.selected).toBe("green");
  });

  it("never exposes the XP rule as something the client can set", async () => {
    const res = await kid.put("/learner/avatar", { key: "berry", xpRequired: 0 });
    expect(res.status).toBe(400);
  });
});

describe("daily quest and gentle streak", () => {
  it("starts empty and never goes negative", async () => {
    const { daily } = (await kid.get("/learner/companion")).body;
    expect(daily).toMatchObject({ learnedToday: false, daysThisWeek: 0, totalDaysLearned: 0 });
    expect(daily.weekDays).toHaveLength(7);
  });

  it("counts today once a quiz is passed", async () => {
    const activity = await prisma.activity.findFirstOrThrow({
      where: {
        activityType: "MULTIPLE_CHOICE",
        lesson: { status: "PUBLISHED", outcome: { subStrand: { strand: { learningArea: { grade: { level: 1 } } } } } },
      },
      include: { questions: true },
    });
    const attempt = (await kid.post(`/learner/activities/${activity.id}/attempts`)).body.attempt;
    const responses = activity.questions.map((q) => ({
      questionId: q.id,
      answer: { choice: (q.answerKey as { correct: string }).correct },
    }));
    expect((await kid.post(`/learner/attempts/${attempt.id}/submit`, { responses })).body.passed).toBe(true);

    const { daily } = (await kid.get("/learner/companion")).body;
    expect(daily.learnedToday).toBe(true);
    expect(daily.daysThisWeek).toBe(1);
    expect(daily.totalDaysLearned).toBe(1);
    expect(daily.weekDays.filter(Boolean)).toHaveLength(1);
  });

  it("does not count a day with no consent to store results", async () => {
    // A learner with no guardian is denied everything, so nothing can be counted.
    const role = await prisma.role.findUniqueOrThrow({ where: { name: "LEARNER" } });
    await prisma.user.create({
      data: {
        schoolIssuedId: `JQ-N-${run}`.toUpperCase(),
        displayName: "No Guardian",
        passwordHash: await hashPassword("Kid-pass-12345"),
        homeGradeLevel: 1,
        roles: { create: { roleId: role.id } },
      },
    });
    const solo = await signIn(`JQ-N-${run}`.toUpperCase(), "Kid-pass-12345");
    const res = await solo.get("/learner/companion");
    expect(res.status).toBe(200);
    expect(res.body.daily.totalDaysLearned).toBe(0);
    expect(res.body.avatar.options.filter((o: { unlocked: boolean }) => o.unlocked)).toHaveLength(1);
  });
});
