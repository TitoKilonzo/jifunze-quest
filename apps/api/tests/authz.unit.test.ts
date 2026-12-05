import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@jq/shared-types";
import { hashToken, SESSION_COOKIE } from "../src/middleware/auth";

const sessions = new Map<
  string,
  {
    sessionId: string;
    userId: string;
    displayName: string;
    roles: Role[];
    csrfToken: string;
    mustChangePassword: boolean;
  }
>();

vi.mock("../src/modules/auth/auth.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/modules/auth/auth.service")>();
  return {
    ...actual,
    findSession: vi.fn(async (tokenHash: string) => sessions.get(tokenHash) ?? null),
  };
});

import { createApp } from "../src/app";

const app = createApp();

function registerSession(token: string, roles: Role[], mustChangePassword = false) {
  const csrfToken = `csrf-${token}`;
  sessions.set(hashToken(token), {
    sessionId: `sess-${token}`,
    userId: `user-${token}`,
    displayName: `Test ${roles[0]}`,
    roles,
    csrfToken,
    mustChangePassword,
  });
  return { cookie: `${SESSION_COOKIE}=${token}`, csrfToken };
}

describe("JQ-802 endpoint authorisation, CSRF, and origin checks", () => {
  beforeEach(() => {
    sessions.clear();
  });

  it("rejects unauthenticated requests across protected endpoints with 401", async () => {
    const endpoints: Array<{ method: "get" | "post" | "put" | "patch"; path: string }> = [
      { method: "get", path: "/api/v1/learner/assignments" },
      { method: "get", path: "/api/v1/learner/tutor-status" },
      { method: "get", path: "/api/v1/learner/attempts/a1/result" },
      { method: "get", path: "/api/v1/learner/leaderboard" },
      { method: "put", path: "/api/v1/learner/leaderboard/preference" },
      { method: "get", path: "/api/v1/teacher/assignments" },
      { method: "post", path: "/api/v1/teacher/assignments" },
      { method: "get", path: "/api/v1/teacher/learners/l1/retakes" },
      { method: "post", path: "/api/v1/teacher/learners/l1/retakes" },
      { method: "get", path: "/api/v1/teacher/challenges" },
      { method: "get", path: "/api/v1/parent/children" },
      { method: "post", path: "/api/v1/parent/children/l1/consent" },
      { method: "post", path: "/api/v1/parent/children/l1/erasure-request" },
      { method: "get", path: "/api/v1/notifications" },
      { method: "post", path: "/api/v1/reports" },
      { method: "get", path: "/api/v1/admin/users" },
      { method: "patch", path: "/api/v1/admin/users/u1/status" },
      { method: "post", path: "/api/v1/admin/users/u1/erase" },
      { method: "get", path: "/api/v1/admin/erasure-requests" },
      { method: "post", path: "/api/v1/admin/erasure-requests/e1/review" },
      { method: "post", path: "/api/v1/admin/retention/purge" },
      { method: "get", path: "/api/v1/admin/contact-messages" },
      { method: "patch", path: "/api/v1/admin/contact-messages/c1" },
      { method: "get", path: "/api/v1/admin/media" },
      { method: "post", path: "/api/v1/admin/media/uploads" },
      { method: "get", path: "/api/v1/admin/curriculum/lessons" },
    ];

    for (const ep of endpoints) {
      const res = await request(app)[ep.method](ep.path).send({});
      expect(res.status, `${ep.method.toUpperCase()} ${ep.path}`).toBe(401);
    }
  });

  it("rejects mutating requests from untrusted origins with 403 BAD_ORIGIN", async () => {
    const res = await request(app)
      .post("/api/v1/auth/sign-in")
      .set("Origin", "https://evil.example")
      .send({ identifier: "learner@jifunze.ac.ke", password: "Jifunze@123" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("BAD_ORIGIN");
  });

  it("rejects mutating requests without a valid CSRF token", async () => {
    const teacher = registerSession("t-csrf", ["TEACHER"]);
    const res = await request(app).post("/api/v1/teacher/assignments").set("Cookie", teacher.cookie).send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("CSRF");
  });

  it("blocks accounts with temporary passwords from portal endpoints", async () => {
    const temp = registerSession("t-temp", ["TEACHER"], true);
    const res = await request(app).get("/api/v1/teacher/assignments").set("Cookie", temp.cookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");
  });

  it("enforces strict role isolation across learner, teacher, parent, and admin routes", async () => {
    const learner = registerSession("l-1", ["LEARNER"]);
    const teacher = registerSession("t-1", ["TEACHER"]);
    const parent = registerSession("p-1", ["PARENT"]);
    const admin = registerSession("a-1", ["ADMIN"]);

    // Learner cannot access teacher, parent, or admin endpoints
    expect((await request(app).get("/api/v1/teacher/assignments").set("Cookie", learner.cookie)).status).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/teacher/learners/u1/retakes")
          .set("Cookie", learner.cookie)
          .set("x-csrf-token", learner.csrfToken)
          .send({})
      ).status,
    ).toBe(403);
    expect((await request(app).get("/api/v1/parent/children").set("Cookie", learner.cookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/admin/users").set("Cookie", learner.cookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/admin/erasure-requests").set("Cookie", learner.cookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/admin/curriculum/lessons").set("Cookie", learner.cookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/admin/contact-messages").set("Cookie", learner.cookie)).status).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/admin/users/u1/erase")
          .set("Cookie", learner.cookie)
          .set("x-csrf-token", learner.csrfToken)
          .send({})
      ).status,
    ).toBe(403);

    // Teacher cannot access learner leaderboard, parent, or admin endpoints
    expect((await request(app).get("/api/v1/learner/assignments").set("Cookie", teacher.cookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/learner/leaderboard").set("Cookie", teacher.cookie)).status).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/parent/children/u1/consent")
          .set("Cookie", teacher.cookie)
          .set("x-csrf-token", teacher.csrfToken)
          .send({ consentGranted: true })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/admin/media/uploads")
          .set("Cookie", teacher.cookie)
          .set("x-csrf-token", teacher.csrfToken)
          .send({})
      ).status,
    ).toBe(403);

    // Parent cannot access teacher assignment creation, learner leaderboard, or admin endpoints
    expect((await request(app).get("/api/v1/teacher/assignments").set("Cookie", parent.cookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/learner/leaderboard").set("Cookie", parent.cookie)).status).toBe(403);
    expect((await request(app).get("/api/v1/admin/users").set("Cookie", parent.cookie)).status).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/admin/retention/purge")
          .set("Cookie", parent.cookie)
          .set("x-csrf-token", parent.csrfToken)
          .send({})
      ).status,
    ).toBe(403);

    // Admin cannot erase their own active account (self-protection)
    const selfErase = await request(app)
      .post("/api/v1/admin/users/user-a-1/erase")
      .set("Cookie", admin.cookie)
      .set("x-csrf-token", admin.csrfToken)
      .send({});
    expect(selfErase.status).toBe(400);
    expect(selfErase.body.error.code).toBe("CANNOT_ERASE_SELF");
  });

  it("validates payloads and public contact honeypot before touching downstream services", async () => {
    const teacher = registerSession("t-val", ["TEACHER"]);
    const badAssignment = await request(app)
      .post("/api/v1/teacher/assignments")
      .set("Cookie", teacher.cookie)
      .set("x-csrf-token", teacher.csrfToken)
      .send({ classroomId: "", title: "x" });
    expect(badAssignment.status).toBe(400);

    const badSignIn = await request(app).post("/api/v1/auth/sign-in").send({ password: "short" });
    expect(badSignIn.status).toBe(400);

    const spamContact = await request(app).post("/api/v1/public/contact").send({
      name: "Teacher Demo",
      phone: "+254712345678",
      message: "Automated spam payload test message.",
      website: "https://bot.example",
    });
    expect(spamContact.status).toBe(400);

    const shortContact = await request(app).post("/api/v1/public/contact").send({
      name: "Teacher Demo",
      phone: "+254712345678",
      message: "Hi",
    });
    expect(shortContact.status).toBe(400);
  });
});
