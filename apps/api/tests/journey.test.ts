/**
 * Release 1 vertical slice against a real, migrated and seeded PostgreSQL.
 * Each run creates its own learner, so it can be repeated safely.
 */
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";
import { hashPassword } from "../src/modules/auth/auth.service";
import { hashToken } from "../src/middleware/auth";
import { calculateMastery } from "../src/modules/progress/mastery";

import { grantAllConsent } from "./consent-fixture";
const app = createApp();
const password = process.env.SEED_PASSWORD || "Jifunze@123";
const run = randomBytes(4).toString("hex");

async function signIn(email: string) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/sign-in").send({ email, password });
  expect(res.status).toBe(200);
  const csrf: string = res.body.csrfToken;
  return {
    id: res.body.user.id as string,
    get: (url: string) => agent.get(`/api/v1${url}`),
    post: (url: string, body: object = {}) => agent.post(`/api/v1${url}`).set("x-csrf-token", csrf).send(body),
    delete: (url: string) => agent.delete(`/api/v1${url}`).set("x-csrf-token", csrf),
    raw: agent,
  };
}

async function makeUser(email: string, role: "LEARNER" | "TEACHER" | "PARENT", classroomId?: string) {
  const r = await prisma.role.findUniqueOrThrow({ where: { name: role } });
  const user = await prisma.user.create({
    data: {
      email,
      displayName: `Test ${role} ${run}`,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: r.id } },
    },
  });
  if (classroomId) {
    await prisma.classroomMember.create({ data: { classroomId, userId: user.id, memberType: "LEARNER" } });
  }
  if (role === "LEARNER") await grantAllConsent(user.id);
  return user;
}

type Client = Awaited<ReturnType<typeof signIn>>;
let learner: Client, other: Client, teacher: Client, outsider: Client, stranger: Client, admin: Client;
let lesson: any, matching: any, answers: any[];
const registrationEmail = `register-${run}@jifunze.test`;
const adminCreatedEmail = `admin-created-${run}@jifunze.test`;
const schoolCode = `TEST-${run.toUpperCase()}`;
let registrationCreated = false;
let adminCreatedUserId: string | undefined;
let createdSchoolId: string | undefined;
let createdClassroomId: string | undefined;
let createdReportId: string | undefined;
let createdEvidenceId: string | undefined;
let createdEvidenceOutcomeId: string | undefined;

/** Test-only: reads the answer key straight from the database. */
async function correctAnswers(activityId: string) {
  const qs = await prisma.question.findMany({ where: { activityId } });
  return qs.map((q) => {
    const key = q.answerKey as any;
    return { questionId: q.id, answer: q.questionType === "MATCHING" ? { pairs: key.pairs } : { choice: key.correct } };
  });
}

beforeAll(async () => {
  const room = await prisma.classroom.findFirstOrThrow({ where: { name: "Grade 1 Blue" } });
  await makeUser(`l1-${run}@jifunze.test`, "LEARNER", room.id);
  await makeUser(`l2-${run}@jifunze.test`, "LEARNER", room.id);
  await makeUser(`t-${run}@jifunze.test`, "TEACHER"); // teaches no classroom
  await makeUser(`p-${run}@jifunze.test`, "PARENT"); // linked to no child
  learner = await signIn(`l1-${run}@jifunze.test`);
  other = await signIn(`l2-${run}@jifunze.test`);
  outsider = await signIn(`t-${run}@jifunze.test`);
  stranger = await signIn(`p-${run}@jifunze.test`);
  teacher = await signIn("teacher@jifunze.ac.ke");
  admin = await signIn("admin@jifunze.ac.ke");
});
afterAll(async () => {
  if (createdEvidenceId && createdEvidenceOutcomeId) {
    await prisma.auditLog.deleteMany({ where: { target: createdEvidenceId } });
    await prisma.masteryEvidence.deleteMany({ where: { sourceType: "PRACTICAL", sourceId: createdEvidenceId } });
    await prisma.practicalEvidence.deleteMany({ where: { id: createdEvidenceId } });
    const remainingEvidence = await prisma.masteryEvidence.findMany({
      where: { learnerId: learner.id, outcomeId: createdEvidenceOutcomeId },
      select: { score: true },
    });
    if (remainingEvidence.length) {
      await prisma.learnerMastery.update({
        where: { learnerId_outcomeId: { learnerId: learner.id, outcomeId: createdEvidenceOutcomeId } },
        data: {
          evidenceCount: remainingEvidence.length,
          masteryLevel: calculateMastery(remainingEvidence.map(({ score }) => score)),
        },
      });
    } else {
      await prisma.learnerMastery.deleteMany({
        where: { learnerId: learner.id, outcomeId: createdEvidenceOutcomeId },
      });
    }
  }
  if (createdReportId) {
    await prisma.auditLog.deleteMany({ where: { target: createdReportId } });
    await prisma.contentReport.deleteMany({ where: { id: createdReportId } });
  }
  if (createdSchoolId) {
    await prisma.auditLog.deleteMany({
      where: {
        target: {
          in: [
            createdSchoolId,
            ...(createdClassroomId ? [createdClassroomId] : []),
            ...(createdClassroomId ? [`${createdClassroomId}:${learner.id}`] : []),
          ],
        },
      },
    });
    await prisma.classroomMember.deleteMany({ where: { classroom: { schoolId: createdSchoolId } } });
    await prisma.schoolMembership.deleteMany({ where: { schoolId: createdSchoolId } });
    await prisma.classroom.deleteMany({ where: { schoolId: createdSchoolId } });
    await prisma.school.deleteMany({ where: { id: createdSchoolId } });
  }
  if (adminCreatedUserId) {
    await prisma.auditLog.deleteMany({ where: { target: adminCreatedUserId } });
    await prisma.user.deleteMany({ where: { email: adminCreatedEmail } });
  }
  if (registrationCreated) await prisma.user.deleteMany({ where: { email: registrationEmail } });
  await prisma.$disconnect();
});

describe("security", () => {
  it("requires a session", async () => {
    expect((await request(app).get("/api/v1/learner/progress")).status).toBe(401);
  });
  it("sets an HTTP-only cookie", async () => {
    const res = await request(app).post("/api/v1/auth/sign-in").send({ email: "learner@jifunze.ac.ke", password });
    expect(res.headers["set-cookie"]?.[0]).toMatch(/HttpOnly/);
  });
  it("enforces roles", async () => {
    expect((await learner.get("/admin/curriculum/versions")).status).toBe(403);
    expect((await teacher.get("/learner/progress")).status).toBe(403);
    expect((await learner.post("/admin/users")).status).toBe(403);
  });
  it("lets only administrators read the request-ip diagnostic", async () => {
    expect((await request(app).get("/api/v1/admin/diagnostics/request-ip")).status).toBe(401);
    expect((await learner.get("/admin/diagnostics/request-ip")).status).toBe(403);
    const res = await admin.get("/admin/diagnostics/request-ip");
    expect(res.status).toBe(200);
    expect(typeof res.body.ip).toBe("string");
    expect(typeof res.body.trustProxy).toBe("number");
  });
  it("lets admins create audited accounts that must change their temporary password", async () => {
    const created = await admin.post("/admin/users", {
      displayName: "Temporary Teacher",
      email: adminCreatedEmail,
      role: "TEACHER",
      temporaryPassword: "Temporary Password 123!",
    });
    expect(created.status).toBe(201);
    adminCreatedUserId = created.body.user.id;
    expect(created.body.user).toMatchObject({
      email: adminCreatedEmail,
      roles: ["TEACHER"],
      mustChangePassword: true,
    });
    expect(created.body.user.passwordHash).toBeUndefined();
    expect(created.body.user.temporaryPassword).toBeUndefined();
    expect(
      await prisma.auditLog.findFirst({
        where: { actorId: admin.id, action: "USER_CREATED", target: adminCreatedUserId },
      }),
    ).not.toBeNull();

    const agent = request.agent(app);
    const signedIn = await agent
      .post("/api/v1/auth/sign-in")
      .send({ email: adminCreatedEmail, password: "Temporary Password 123!" });
    expect(signedIn.status).toBe(200);
    expect(signedIn.body.user.mustChangePassword).toBe(true);
    expect((await agent.get("/api/v1/teacher/classrooms")).body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");

    const changed = await agent
      .post("/api/v1/auth/change-password")
      .set("x-csrf-token", signedIn.body.csrfToken)
      .send({ currentPassword: "Temporary Password 123!", newPassword: "A new secure password 456!" });
    expect(changed.status).toBe(200);
    expect(changed.body.user.mustChangePassword).toBe(false);
    expect((await agent.get("/api/v1/teacher/classrooms")).status).toBe(200);
  });
  it("lets admins create and audit schools, classrooms, and enrolments", async () => {
    const school = await admin.post("/admin/schools", { name: "Test School", code: schoolCode });
    expect(school.status).toBe(201);
    const schoolId = school.body.school.id as string;
    createdSchoolId = schoolId;

    const classroom = await admin.post(`/admin/schools/${schoolId}/classrooms`, {
      name: "Test Blue",
      gradeLevel: 1,
    });
    expect(classroom.status).toBe(201);
    const classroomId = classroom.body.classroom.id as string;
    createdClassroomId = classroomId;

    const enrolled = await admin.post(`/admin/classrooms/${classroomId}/enrolments`, {
      email: `l1-${run}@jifunze.test`,
      memberType: "LEARNER",
    });
    expect(enrolled.status).toBe(201);
    expect(enrolled.body.member.memberType).toBe("LEARNER");
    expect(enrolled.body.member).toMatchObject({ id: learner.id, displayName: `Test LEARNER ${run}` });
    expect(enrolled.body.member).not.toHaveProperty("userId");
    expect(enrolled.body.member).not.toHaveProperty("classroomId");
    expect(
      (
        await admin.post(`/admin/classrooms/${classroomId}/enrolments`, {
          email: `t-${run}@jifunze.test`,
          memberType: "LEARNER",
        })
      ).status,
    ).toBe(400);

    const listed = await admin.get("/admin/schools");
    expect(listed.body.schools.find((item: any) => item.id === schoolId).classrooms[0].members).toEqual([
      { memberType: "LEARNER", user: { id: learner.id, displayName: `Test LEARNER ${run}` } },
    ]);

    const inbox = await learner.get("/notifications");
    const enrollmentNotification = inbox.body.notifications.find((item: any) => item.title === "Classroom enrollment");
    expect(enrollmentNotification).toBeDefined();
    expect(enrollmentNotification.readAt).toBeNull();
    expect((await other.post(`/notifications/${enrollmentNotification.id}/read`)).status).toBe(404);
    expect((await learner.post("/notifications/preferences", { inAppEnabled: false })).status).toBe(200);
    expect((await learner.get("/notifications")).body.inAppEnabled).toBe(false);

    expect((await admin.delete(`/admin/classrooms/${classroomId}/enrolments/${learner.id}`)).status).toBe(204);
    expect(
      await prisma.auditLog.findMany({
        where: {
          actorId: admin.id,
          action: {
            in: ["SCHOOL_CREATED", "CLASSROOM_CREATED", "CLASSROOM_MEMBER_ENROLLED", "CLASSROOM_MEMBER_REMOVED"],
          },
          target: { in: [schoolId, classroomId, `${classroomId}:${learner.id}`] },
        },
      }),
    ).toHaveLength(4);
  });
  it("lets users report published content and only admins moderate reports", async () => {
    const lesson = await prisma.lesson.findFirstOrThrow({
      where: { status: "PUBLISHED" },
      select: { id: true },
    });
    const created = await learner.post("/reports", {
      contentType: "LESSON",
      contentId: lesson.id,
      reason: "INCORRECT",
      details: "A statement needs a review.",
    });
    expect(created.status).toBe(201);
    createdReportId = created.body.report.id;

    expect(
      (await teacher.post(`/admin/content-reports/${createdReportId}/moderate`, { status: "RESOLVED" })).status,
    ).toBe(403);
    const moderated = await admin.post(`/admin/content-reports/${createdReportId}/moderate`, {
      status: "RESOLVED",
      moderationNote: "Reviewed and corrected.",
    });
    expect(moderated.status).toBe(200);
    expect(moderated.body.report.status).toBe("RESOLVED");
    expect(
      await prisma.auditLog.findFirst({
        where: { actorId: admin.id, action: "CONTENT_REPORT_RESOLVED", target: createdReportId },
      }),
    ).not.toBeNull();
  });
  it("rejects writes without a CSRF token", async () => {
    expect((await learner.raw.post("/api/v1/auth/sign-out")).status).toBe(403);
  });
  it("rejects foreign origins", async () => {
    const res = await request(app).post("/api/v1/auth/sign-in").set("origin", "https://evil.test").send({});
    expect(res.status).toBe(403);
  });
});

describe("public visitors", () => {
  it("creates an adult parent account without starting a session", async () => {
    const agent = request.agent(app);
    const body = {
      displayName: "Test Guardian",
      email: registrationEmail,
      password: "Test Guardian Password",
      adultConfirmation: true,
    };
    const created = await agent.post("/api/v1/auth/register").send(body);
    registrationCreated = created.status === 201;
    expect(created.status).toBe(201);
    expect(created.headers["set-cookie"]).toBeUndefined();
    expect(created.body.message).toBe("Account created. Sign in to continue.");
    expect((await agent.get("/api/v1/auth/me")).status).toBe(401);
    const account = await prisma.user.findUniqueOrThrow({
      where: { email: registrationEmail },
      include: { roles: { include: { role: true } } },
    });
    expect(account.roles.map(({ role }) => role.name)).toEqual(["PARENT"]);
    const duplicate = await request(app).post("/api/v1/auth/register").send(body);
    expect(duplicate.status).toBe(created.status);
    expect(duplicate.body.message).toBe(created.body.message);
    expect(
      (
        await request(app)
          .post("/api/v1/auth/register")
          .send({ ...body, email: `minor-${run}@jifunze.test`, adultConfirmation: false })
      ).status,
    ).toBe(400);

    const signedIn = request.agent(app);
    const session = await signedIn.post("/api/v1/auth/sign-in").send({
      email: registrationEmail,
      password: body.password,
    });
    expect(session.status).toBe(200);
    const token = randomBytes(32).toString("base64url");
    const tokenRecord = await prisma.passwordResetToken.create({
      data: {
        userId: account.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 30 * 60_000),
      },
    });
    const reset = await request(app).post("/api/v1/auth/reset-password").send({
      token,
      newPassword: "A new guardian password",
    });
    expect(reset.status).toBe(200);
    expect((await prisma.passwordResetToken.findUnique({ where: { id: tokenRecord.id } }))?.usedAt).not.toBeNull();
    expect((await signedIn.get("/api/v1/auth/me")).status).toBe(401);
    expect(
      (await request(app).post("/api/v1/auth/reset-password").send({ token, newPassword: "Another guardian password" }))
        .status,
    ).toBe(400);

    const expiredToken = randomBytes(32).toString("base64url");
    await prisma.passwordResetToken.create({
      data: {
        userId: account.id,
        tokenHash: hashToken(expiredToken),
        expiresAt: new Date(Date.now() - 1),
      },
    });
    expect(
      (
        await request(app)
          .post("/api/v1/auth/reset-password")
          .send({ token: expiredToken, newPassword: "A new guardian password" })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app).post("/api/v1/auth/sign-in").send({
          email: registrationEmail,
          password: body.password,
        })
      ).status,
    ).toBe(401);
    const signedInAgain = await request(app)
      .post("/api/v1/auth/sign-in")
      .send({ email: registrationEmail, password: "A new guardian password" });
    expect(signedInAgain.status).toBe(200);
  });

  it("see grade, subject and topic names only", async () => {
    const res = await request(app).get("/api/v1/public/curriculum");
    expect(res.status).toBe(200);
    // Compare field names exactly, so any newly exposed field fails this test.
    expect(Object.keys(res.body).sort()).toEqual(["grades", "sourceNote"]);
    for (const grade of res.body.grades) {
      expect(Object.keys(grade).sort()).toEqual(["learningAreas", "level"]);
      for (const area of grade.learningAreas) {
        expect(Object.keys(area).sort()).toEqual(["name", "topics"]);
        expect(area.topics.every((t: unknown) => typeof t === "string")).toBe(true);
      }
    }
    expect(res.body.grades[0].learningAreas.map((a: any) => a.name)).toContain("Environmental Activities");
    expect(JSON.stringify(res.body)).not.toContain("We keep our bodies"); // lesson text
  });
});

describe("Release 1 learner journey", () => {
  it("shows only the learner's grade", async () => {
    const res = await learner.get("/learner/curriculum");
    expect(res.body.grades.map((g: any) => g.level)).toEqual([1]);
    const env = res.body.grades[0].learningAreas.find((a: any) => a.name === "Environmental Activities");
    const id = env.strands[0].subStrands[0].outcomes[0].lessons[0].id;
    const opened = await learner.get(`/learner/lessons/${id}`);
    expect(opened.status).toBe(200);
    lesson = opened.body.lesson;
    matching = lesson.activities.find((a: any) => a.activityType === "MATCHING");
  });
  it("never sends the answer key", () => {
    expect(JSON.stringify(lesson)).not.toMatch(/answerKey|answer_key|"correct"|"pairs"/);
  });
  it("grades on the server, awards XP once, and ignores client-sent scores", async () => {
    const attempt = (await learner.post(`/learner/activities/${matching.id}/attempts`)).body.attempt;
    answers = await correctAnswers(matching.id);
    expect((await other.post(`/learner/attempts/${attempt.id}/submit`, { responses: answers })).status).toBe(404);

    // Five identical submissions at the same moment.
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        learner.post(`/learner/attempts/${attempt.id}/submit`, { responses: answers, score: 0, xp: 9999 }),
      ),
    );
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(results.filter((r) => !r.body.duplicate)).toHaveLength(1);
    expect(results.every((r) => r.body.score === 100)).toBe(true);
    expect(results.reduce((s, r) => s + r.body.xpAwarded, 0)).toBe(matching.xpReward);
    expect(results.find((r) => !r.body.duplicate)?.body.newQuests).toContain("First steps");
    expect(await prisma.assessmentResult.count({ where: { attemptId: attempt.id } })).toBe(1);
  });
  it("does not award XP again on a retake, and enforces the retake limit", async () => {
    // Parallel starts must share one open attempt.
    const starts = await Promise.all([1, 2, 3].map(() => learner.post(`/learner/activities/${matching.id}/attempts`)));
    expect(new Set(starts.map((s) => s.body.attempt.id)).size).toBe(1);
    const second = await learner.post(`/learner/attempts/${starts[0]!.body.attempt.id}/submit`, { responses: answers });
    expect(second.body.xpAwarded).toBe(0);
    const third = (await learner.post(`/learner/activities/${matching.id}/attempts`)).body.attempt;
    await learner.post(`/learner/attempts/${third.id}/submit`, { responses: answers });
    expect((await learner.post(`/learner/activities/${matching.id}/attempts`)).status).toBe(409);
  });
  it("persists progress across a new sign-in, without over-claiming mastery", async () => {
    let report = (await learner.get("/learner/progress")).body;
    expect(report.lessons[0].status).toBe("IN_PROGRESS");

    const quiz = lesson.activities.find((a: any) => a.id !== matching.id);
    const attempt = (await learner.post(`/learner/activities/${quiz.id}/attempts`)).body.attempt;
    await learner.post(`/learner/attempts/${attempt.id}/submit`, { responses: await correctAnswers(quiz.id) });

    const again = await signIn(`l1-${run}@jifunze.test`);
    report = (await again.get("/learner/progress")).body;
    // Activity XP is exactly the two activities. Quest rewards (JQ-505) are extra XP on top, so the
    // total must equal everything the learner was paid, not just the activities.
    const paid = (sourceType?: string) =>
      prisma.xpTransaction.aggregate({
        where: { learnerId: learner.id, ...(sourceType ? { sourceType } : {}) },
        _sum: { points: true },
      });
    expect((await paid("ACTIVITY"))._sum.points).toBe(matching.xpReward + quiz.xpReward);
    expect(report.totalXp).toBe((await paid())._sum.points);
    expect(report.lessons[0].status).toBe("COMPLETED");
    expect(report.badges.map((b: any) => b.code).sort()).toEqual(["FIRST_QUEST", "PERFECT_SCORE"]);
    expect(report.mastery[0]).toMatchObject({ evidenceCount: 2, level: "NOT_ENOUGH_EVIDENCE" });
  });
  it("lets only the assigned teacher see results", async () => {
    const url = `/teacher/learners/${learner.id}/report`;
    const res = await teacher.get(url);
    expect(res.status).toBe(200);
    expect(res.body.results.length).toBeGreaterThan(0);
    expect((await outsider.get(url)).status).toBe(404);
    expect((await stranger.get(`/parent/children/${learner.id}/report`)).status).toBe(404);

    const outcomesUrl = `/teacher/learners/${learner.id}/outcomes`;
    expect((await outsider.get(outcomesUrl)).status).toBe(404);
    const outcomes = await teacher.get(outcomesUrl);
    expect(outcomes.status).toBe(200);
    expect(outcomes.body.outcomes.length).toBeGreaterThan(0);
    const outcomeId = outcomes.body.outcomes[0].id as string;
    const evidenceCountBefore = await prisma.masteryEvidence.count({
      where: { learnerId: learner.id, outcomeId },
    });
    expect(
      (
        await teacher.post(`/teacher/learners/${learner.id}/evidence`, {
          outcomeId,
          score: 101,
          observation: "Observed the practical activity.",
        })
      ).status,
    ).toBe(400);

    const created = await teacher.post(`/teacher/learners/${learner.id}/evidence`, {
      outcomeId,
      score: 90,
      observation: "Completed the practical task independently.",
    });
    expect(created.status).toBe(201);
    createdEvidenceId = created.body.evidence.id;
    createdEvidenceOutcomeId = outcomeId;
    expect(created.body.evidence).toMatchObject({ learnerId: learner.id, teacherId: teacher.id, outcomeId, score: 90 });
    expect(
      await prisma.learnerMastery.findUnique({
        where: { learnerId_outcomeId: { learnerId: learner.id, outcomeId } },
      }),
    ).toMatchObject({ evidenceCount: evidenceCountBefore + 1 });
    expect(
      await prisma.masteryEvidence.findUnique({
        where: {
          learnerId_outcomeId_sourceType_sourceId: {
            learnerId: learner.id,
            outcomeId,
            sourceType: "PRACTICAL",
            sourceId: createdEvidenceId!,
          },
        },
      }),
    ).not.toBeNull();
    expect(
      await prisma.auditLog.findFirst({
        where: { actorId: teacher.id, action: "PRACTICAL_EVIDENCE_ADDED", target: createdEvidenceId },
      }),
    ).not.toBeNull();
  });
  it("calls the tutor through the provider interface", async () => {
    const res = await learner.post(`/learner/lessons/${lesson.id}/tutor`, { question: "Why do we use soap?" });
    expect(res.body.provider).toBe("mock");
  });
});

describe("curriculum and AI controls", () => {
  it("imports as a hidden draft and rejects duplicates and bad answer keys", async () => {
    const doc = {
      name: `Test ${run}`,
      version: "1",
      sourceNote: "test",
      grades: [
        {
          level: 2,
          learningAreas: [
            {
              name: "A",
              strands: [
                {
                  code: "S",
                  title: "S",
                  subStrands: [
                    { code: "SS", title: "SS", outcomes: [{ code: "O", description: "Outcome", lessons: [] }] },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    const res = await admin.post("/admin/curriculum/import", doc);
    expect(res.status).toBe(201);
    expect(res.body.version.status).toBe("DRAFT");
    expect((await admin.post("/admin/curriculum/import", doc)).status).toBe(409);
    const bad: any = structuredClone(doc);
    bad.version = "2";
    bad.grades[0].learningAreas[0].strands[0].subStrands[0].outcomes[0].lessons = [
      {
        title: "L",
        content: "C",
        activities: [
          {
            title: "A",
            type: "MULTIPLE_CHOICE",
            questions: [
              {
                type: "MULTIPLE_CHOICE",
                content: "Q",
                options: [
                  { key: "a", content: "1" },
                  { key: "b", content: "2" },
                ],
                answer: { correct: "z" },
              },
            ],
          },
        ],
      },
    ];
    expect((await admin.post("/admin/curriculum/import", bad)).status).toBe(400);
    await prisma.curriculumVersion.delete({ where: { id: res.body.version.id } });
  });
  it("answers duplicate codes with 409 and saves nothing", async () => {
    const strand = {
      code: "S",
      title: "S",
      subStrands: [{ code: "SS", title: "SS", outcomes: [{ code: "O", description: "D" }] }],
    };
    const name = `Dup ${run}`;
    const res = await admin.post("/admin/curriculum/import", {
      name,
      version: "1",
      sourceNote: "test",
      grades: [{ level: 3, learningAreas: [{ name: "A", strands: [strand, strand] }] }],
    });
    expect(res.status).toBe(409);
    expect(await prisma.curriculumVersion.count({ where: { name } })).toBe(0);
  });
  it("keeps AI output as a draft until reviewed, once", async () => {
    const outcome = await prisma.learningOutcome.findFirstOrThrow();
    const gen = (await admin.post("/admin/ai/generations", { outcomeId: outcome.id })).body.generation;
    expect(gen.status).toBe("DRAFT");
    expect((await admin.post(`/admin/ai/generations/${gen.id}/review`, { decision: "APPROVED" })).status).toBe(200);
    expect((await admin.post(`/admin/ai/generations/${gen.id}/review`, { decision: "REJECTED" })).status).toBe(409);
  });
  it("labels unfinished endpoints with their ticket", async () => {
    const res = await admin.get("/admin/analytics");
    expect(res.status).toBe(501);
    expect(res.body.error.ticket).toBe("JQ-707");
  });
});
