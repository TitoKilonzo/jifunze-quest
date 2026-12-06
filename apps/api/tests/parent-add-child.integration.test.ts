/** A parent adds a child, the child signs in with the issued ID, and consent rules still apply. */
import { randomBytes } from "node:crypto";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";
import { hashPassword } from "../src/modules/auth/auth.service";

const app = createApp();
const run = randomBytes(4).toString("hex");
const parentPassword = "A-long-parent-pass-1";

async function signIn(identifier: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/sign-in").send({ identifier, password });
  expect(res.status).toBe(200);
  const csrf: string = res.body.csrfToken;
  return {
    get: (url: string) => agent.get(`/api/v1${url}`),
    post: (url: string, body: object = {}) => agent.post(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
  };
}

const allOn = { learning_progress: true, assessment_results: true, teacher_feedback: true, ai_tutor: false };
const allOff = { learning_progress: false, assessment_results: false, teacher_feedback: false, ai_tutor: false };

let parent: Awaited<ReturnType<typeof signIn>>;
let otherParent: Awaited<ReturnType<typeof signIn>>;

beforeAll(async () => {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: "PARENT" } });
  for (const tag of ["a", "b"]) {
    await prisma.user.create({
      data: {
        email: `family-${tag}-${run}@jifunze.test`,
        displayName: `Family ${tag}`,
        passwordHash: await hashPassword(parentPassword),
        roles: { create: { roleId: role.id } },
      },
    });
  }
  parent = await signIn(`family-a-${run}@jifunze.test`, parentPassword);
  otherParent = await signIn(`family-b-${run}@jifunze.test`, parentPassword);
});

describe("parent adds a child", () => {
  let child: { learner: { id: string }; signIn: { identifier: string; password: string } };

  it("creates a linked learner and shows the sign-in details once", async () => {
    const res = await parent.post("/parent/children", {
      displayName: "Wanjiru",
      gradeLevel: 1,
      relationship: "Mother",
      purposeDecisions: allOn,
    });
    expect(res.status).toBe(201);
    expect(res.body.signIn.identifier).toMatch(/^JQ-/);
    expect(res.body.signIn.password.length).toBeGreaterThanOrEqual(12);
    child = res.body;

    const list = await parent.get("/parent/children");
    const row = list.body.children.find((c: { learner: { id: string } }) => c.learner.id === child.learner.id);
    expect(row.relationship).toBe("Mother");
    expect(row.consentPurposes).toEqual(allOn);
    // The password is never returned again.
    expect(JSON.stringify(list.body)).not.toContain(child.signIn.password);
  });

  it("lets the child sign in and see published Grade 1 lessons", async () => {
    const kid = await signIn(child.signIn.identifier, child.signIn.password);
    const curriculum = await kid.get("/learner/curriculum");
    expect(curriculum.status).toBe(200);
    expect(curriculum.body.grades.map((g: { level: number }) => g.level)).toEqual([1]);
    expect(JSON.stringify(curriculum.body)).not.toMatch(/isCorrect|correctAnswer|answerKey/i);
  });

  it("gives the child no access to other grades", async () => {
    const res = await parent.post("/parent/children", { displayName: "Baraka", gradeLevel: 5, purposeDecisions: allOff });
    expect(res.status).toBe(201);
    const kid = await signIn(res.body.signIn.identifier, res.body.signIn.password);
    const curriculum = await kid.get("/learner/curriculum");
    expect(curriculum.body.grades.every((g: { level: number }) => g.level === 5)).toBe(true);
  });

  it("keeps a child with no consent from storing progress", async () => {
    const res = await parent.post("/parent/children", { displayName: "Zawadi", gradeLevel: 1, purposeDecisions: allOff });
    const kid = await signIn(res.body.signIn.identifier, res.body.signIn.password);
    const activity = await prisma.activity.findFirstOrThrow({ where: { lesson: { status: "PUBLISHED" } } });
    const attempt = await kid.post(`/learner/activities/${activity.id}/attempts`);
    expect(attempt.status).toBe(403);
  });

  it("resets the child's password for the parent only", async () => {
    const reset = await parent.post(`/parent/children/${child.learner.id}/reset-password`);
    expect(reset.status).toBe(200);
    expect(reset.body.signIn.password).not.toBe(child.signIn.password);
    await signIn(child.signIn.identifier, reset.body.signIn.password);
    const old = await request(app).post("/api/v1/auth/sign-in").send({ identifier: child.signIn.identifier, password: child.signIn.password });
    expect(old.status).toBe(401);

    const stranger = await otherParent.post(`/parent/children/${child.learner.id}/reset-password`);
    expect(stranger.status).toBe(404);
  });

  it("validates input and caps the number of children", async () => {
    expect((await parent.post("/parent/children", { displayName: "X", gradeLevel: 1, purposeDecisions: allOn })).status).toBe(400);
    expect((await parent.post("/parent/children", { displayName: "Tuma", gradeLevel: 12, purposeDecisions: allOn })).status).toBe(400);
    expect((await parent.post("/parent/children", { displayName: "Tuma", gradeLevel: 1 })).status).toBe(400);
    for (let i = 0; i < 6; i += 1) await otherParent.post("/parent/children", { displayName: `Kid ${i}`, gradeLevel: 2, purposeDecisions: allOn });
    const over = await otherParent.post("/parent/children", { displayName: "One more", gradeLevel: 2, purposeDecisions: allOn });
    expect(over.status).toBe(409);
  });
});
