/**
 * JQ-208 against a real, migrated and seeded PostgreSQL (same setup as journey.test.ts).
 * Covers: role enforcement, bad input, draft-only review, publish blocked until approved, and cleanup.
 */
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";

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

let admin: Awaited<ReturnType<typeof signIn>>;
let teacher: Awaited<ReturnType<typeof signIn>>;
let learner: Awaited<ReturnType<typeof signIn>>;
let previousPublishedVersionId: string | undefined;
let createdVersionId: string | undefined;
let createdLessonId = "";

beforeAll(async () => {
  previousPublishedVersionId = (await prisma.curriculumVersion.findFirst({ where: { status: "PUBLISHED" } }))?.id;
  admin = await signIn("admin@jifunze.ac.ke");
  teacher = await signIn("teacher@jifunze.ac.ke");
  learner = await signIn("learner@jifunze.ac.ke");

  const imported = await admin.post("/admin/curriculum/import", {
    name: `Approval Test ${run}`,
    version: "1.0",
    sourceNote: "JQ-208 integration test",
    grades: [
      {
        level: 4,
        learningAreas: [
          {
            name: "Environmental Activities",
            strands: [
              {
                code: "S1",
                title: "Strand 1",
                subStrands: [
                  {
                    code: "SS1",
                    title: "Sub-strand 1",
                    outcomes: [
                      {
                        code: "O1",
                        description: "Identify clean water sources",
                        lessons: [
                          {
                            title: `Lesson ${run}`,
                            content: "Clean water keeps us healthy.",
                            activities: [
                              {
                                title: "Quick check",
                                type: "TRUE_FALSE",
                                questions: [
                                  {
                                    type: "TRUE_FALSE",
                                    content: "Clean water is safe to drink.",
                                    options: [
                                      { key: "t", content: "True" },
                                      { key: "f", content: "False" },
                                    ],
                                    answer: { correct: "t" },
                                  },
                                ],
                              },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  expect(imported.status).toBe(201);
  createdVersionId = imported.body.version.id;
  const lessonsRes = await admin.get(`/admin/curriculum/lessons?q=${encodeURIComponent(`Lesson ${run}`)}`);
  expect(lessonsRes.status).toBe(200);
  expect(lessonsRes.body.lessons).toHaveLength(1);
  createdLessonId = lessonsRes.body.lessons[0].id;
});

afterAll(async () => {
  if (createdLessonId) {
    await prisma.auditLog.deleteMany({ where: { target: createdLessonId } });
  }
  if (createdVersionId) {
    await prisma.auditLog.deleteMany({ where: { target: createdVersionId } });
    await prisma.curriculumVersion.deleteMany({ where: { id: createdVersionId } });
  }
  if (previousPublishedVersionId) {
    await prisma.curriculumVersion.update({
      where: { id: previousPublishedVersionId },
      data: { status: "PUBLISHED" },
    });
  }
  await prisma.$disconnect();
});

describe("per-lesson content review and approval (JQ-208)", () => {
  it("enforces admin role on review and listing endpoints", async () => {
    expect((await learner.get("/admin/curriculum/lessons")).status).toBe(403);
    expect(
      (await teacher.post(`/admin/curriculum/lessons/${createdLessonId}/review`, { decision: "APPROVED" })).status,
    ).toBe(403);
  });

  it("blocks publishing a draft while a lesson is pending or rejected", async () => {
    expect((await admin.post(`/admin/curriculum/versions/${createdVersionId}/publish`)).status).toBe(409);

    const rejected = await admin.post(`/admin/curriculum/lessons/${createdLessonId}/review`, {
      decision: "REJECTED",
      reviewNote: "Needs clearer wording",
    });
    expect(rejected.status).toBe(200);
    expect(rejected.body.lesson.reviewNote).toMatch(/^Rejected:/);

    expect((await admin.post(`/admin/curriculum/versions/${createdVersionId}/publish`)).status).toBe(409);
  });

  it("rejects invalid payloads and unknown lessons", async () => {
    expect(
      (await admin.post(`/admin/curriculum/lessons/${createdLessonId}/review`, { decision: "MAYBE" })).status,
    ).toBe(400);
    expect((await admin.post("/admin/curriculum/lessons/nonexistent-id/review", { decision: "APPROVED" })).status).toBe(
      404,
    );
  });

  it("publishes once every lesson is approved and lets an admin withdraw a published lesson", async () => {
    const approved = await admin.post(`/admin/curriculum/lessons/${createdLessonId}/review`, {
      decision: "APPROVED",
      reviewNote: "Verified for Grade 4",
    });
    expect(approved.status).toBe(200);
    expect(approved.body.lesson.reviewNote).toMatch(/^Approved/);

    const published = await admin.post(`/admin/curriculum/versions/${createdVersionId}/publish`);
    expect(published.status).toBe(200);
    expect(published.body.version.status).toBe("PUBLISHED");

    const postPublishReview = await admin.post(`/admin/curriculum/lessons/${createdLessonId}/review`, {
      decision: "REJECTED",
    });
    expect(postPublishReview.status).toBe(200);
    expect(postPublishReview.body.lesson.status).toBe("DRAFT");
  });
});
