/**
 * JQ-609 against a real, migrated and seeded PostgreSQL (same setup as journey.test.ts).
 * Approved question drafts must enter only a NEW draft version; the published version, learners
 * and mock output are untouched. Everything this file creates is removed afterwards.
 */
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";

const app = createApp();
const password = process.env.SEED_PASSWORD || "Jifunze@123";
const run = randomBytes(4).toString("hex");
const label = `ai-${run}`;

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
const draftIds: string[] = [];
let publishedBefore = 0;
let newVersionId = "";
let outcomeId = "";

async function makeDraft(content: object, status: "APPROVED" | "DRAFT") {
  const model = await prisma.aiModel.findFirstOrThrow();
  const row = await prisma.aiGeneration.create({
    data: { modelId: model.id, promptVersion: `test@${run}`, content, status },
  });
  draftIds.push(row.id);
  return row.id;
}

beforeAll(async () => {
  admin = await signIn("admin@jifunze.ac.ke");
  teacher = await signIn("teacher@jifunze.ac.ke");
  const published = await prisma.curriculumVersion.findFirstOrThrow({ where: { status: "PUBLISHED" } });
  publishedBefore = await prisma.question.count({
    where: {
      activity: {
        lesson: {
          outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: published.id } } } } },
        },
      },
    },
  });
  const outcome = await prisma.learningOutcome.findFirstOrThrow({
    where: {
      lessons: { some: {} },
      subStrand: { strand: { learningArea: { grade: { curriculumVersionId: published.id } } } },
    },
  });
  outcomeId = outcome.id;
});

afterAll(async () => {
  if (newVersionId) {
    await prisma.curriculumVersion.deleteMany({ where: { id: newVersionId } });
    await prisma.auditLog.deleteMany({ where: { action: "AI_DRAFTS_PUBLISH", target: newVersionId } });
  }
  await prisma.aiGeneration.deleteMany({ where: { id: { in: draftIds } } });
});

describe("AI management and publishing (JQ-609)", () => {
  it("keeps the screen's data and actions to administrators", async () => {
    expect((await teacher.get("/admin/ai/generations")).status).toBe(403);
    expect((await teacher.get("/admin/ai/targets")).status).toBe(403);
    expect((await teacher.post("/admin/ai/publish", { version: label })).status).toBe(403);
  });
  it("lists drafts with their questions and the outcomes to generate for", async () => {
    const id = await makeDraft(
      {
        outcomeId,
        questions: [{ content: "Which one helps us stay clean?", options: ["Soap", "Mud"], correctIndex: 0 }],
      },
      "DRAFT",
    );
    const list = (await admin.get("/admin/ai/generations")).body.generations as {
      id: string;
      kind: string;
      questions: unknown[];
    }[];
    const mine = list.find((g) => g.id === id);
    expect(mine?.kind).toBe("QUESTIONS");
    expect(mine?.questions).toHaveLength(1);
    const targets = (await admin.get("/admin/ai/targets")).body.outcomes as { id: string }[];
    expect(targets.some((o) => o.id === outcomeId)).toBe(true);
  });
  it("rejects bad input", async () => {
    expect((await admin.post("/admin/ai/publish", {})).status).toBe(400);
    expect((await admin.post("/admin/ai/publish", { version: label, status: "PUBLISHED" })).status).toBe(400);
  });
  it("adds only approved real drafts to a new draft version and skips the rest", async () => {
    const approved = await makeDraft(
      {
        outcomeId,
        questions: [
          {
            content: "Why do we wash our hands before eating?",
            options: ["To remove germs", "To be late"],
            correctIndex: 0,
          },
        ],
      },
      "APPROVED",
    );
    const mock = await makeDraft(
      {
        outcomeId,
        questions: [{ content: "[MOCK DRAFT] When should we wash?", options: ["Now", "Never"], correctIndex: 0 }],
      },
      "APPROVED",
    );
    const waiting = await makeDraft(
      {
        outcomeId,
        questions: [{ content: "A question nobody reviewed yet", options: ["Yes", "No"], correctIndex: 0 }],
      },
      "DRAFT",
    );
    const res = await admin.post("/admin/ai/publish", { version: label });
    expect(res.status).toBe(201);
    newVersionId = res.body.version.id;
    expect(res.body.version.status).toBe("DRAFT");
    expect(res.body.skipped.map((s: { id: string; reason: string }) => [s.id, s.reason])).toContainEqual([
      mock,
      "MOCK_OUTPUT",
    ]);
    expect(res.body.draftsAdded).toBeGreaterThanOrEqual(1);

    const added = await prisma.question.findMany({
      where: {
        activity: {
          title: { startsWith: "AI practice questions" },
          lesson: {
            outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: newVersionId } } } } },
          },
        },
      },
      include: { options: true },
    });
    expect(added.map((q) => q.content)).toContain("Why do we wash our hands before eating?");
    expect(added.map((q) => q.content)).not.toContain("A question nobody reviewed yet");
    const q = added.find((x) => x.content.startsWith("Why do we wash"))!;
    const key = (q.answerKey as { correct: string }).correct;
    expect(q.options.find((o) => o.key === key)?.content).toBe("To remove germs");

    expect((await prisma.aiGeneration.findUniqueOrThrow({ where: { id: approved } })).status).toBe("PUBLISHED");
    expect((await prisma.aiGeneration.findUniqueOrThrow({ where: { id: mock } })).status).toBe("APPROVED");
    expect((await prisma.aiGeneration.findUniqueOrThrow({ where: { id: waiting } })).status).toBe("DRAFT");
  });
  it("leaves the published version and the learners' content alone", async () => {
    const published = await prisma.curriculumVersion.findFirstOrThrow({ where: { status: "PUBLISHED" } });
    expect(published.id).not.toBe(newVersionId);
    const questions = await prisma.question.count({
      where: {
        activity: {
          lesson: {
            outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: published.id } } } } },
          },
        },
      },
    });
    expect(questions).toBe(publishedBefore);
    // The copy cannot be published until the changed lesson is approved again.
    expect((await admin.post(`/admin/curriculum/versions/${newVersionId}/publish`)).status).toBe(409);
  });
  it("refuses a version label that exists and a second run with nothing left", async () => {
    expect((await admin.post("/admin/ai/publish", { version: label })).status).toBe(409);
    expect((await admin.post("/admin/ai/publish", { version: `${label}-b` })).status).toBe(409);
  });
});
