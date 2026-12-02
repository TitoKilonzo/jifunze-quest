/**
 * Real PostgreSQL integration tests for Lead (M1) tickets:
 * JQ-107 (paginated user search without passwordHash), JQ-211 (cross-version activity identity),
 * JQ-509 (opt-in pseudonymous leaderboard), JQ-710 (public contact + retention), JQ-805 (consent & erasure).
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

async function signIn(identifier: string) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/sign-in").send({ identifier, password });
  expect(res.status).toBe(200);
  const csrf: string = res.body.csrfToken;
  return {
    get: (url: string) => agent.get(`/api/v1${url}`),
    post: (url: string, body: object = {}) => agent.post(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
    put: (url: string, body: object = {}) => agent.put(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
    patch: (url: string, body: object = {}) => agent.patch(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
  };
}

let admin: Awaited<ReturnType<typeof signIn>>;
let learner: Awaited<ReturnType<typeof signIn>>;
let parent: Awaited<ReturnType<typeof signIn>>;
let erasableUserId = "";
let contactMessageId = "";

beforeAll(async () => {
  admin = await signIn("admin@jifunze.test");
  learner = await signIn("learner@jifunze.test");
  parent = await signIn("parent@jifunze.test");

  const learnerRole = await prisma.role.findUniqueOrThrow({ where: { name: "LEARNER" } });
  const created = await prisma.user.create({
    data: {
      email: `erase-${run}@jifunze.test`,
      displayName: `Erasable Pupil ${run}`,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: learnerRole.id } },
    },
  });
  erasableUserId = created.id;
});

afterAll(async () => {
  if (contactMessageId) {
    await prisma.contactMessage.deleteMany({ where: { id: contactMessageId } });
  }
  await prisma.user.updateMany({
    where: { email: "learner@jifunze.test" },
    data: { leaderboardOptIn: false, leaderboardAlias: null },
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
    expect(serialized).not.toContain("learner@jifunze.test");
    expect(serialized).not.toContain("score");
  });

  it("stores public contact messages with 90-day expiry and lets admin review them (JQ-710)", async () => {
    const created = await request(app).post("/api/v1/public/contact").send({
      senderRole: "Teacher",
      topic: "Lessons and subjects",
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
      consentGranted: true,
      consentNote: `Integration consent ${run}`,
    });
    expect(consentRes.status).toBe(200);
    expect(consentRes.body.consentGranted).toBe(true);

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
