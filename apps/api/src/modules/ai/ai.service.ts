import { z } from "zod";
import { prisma } from "../../infrastructure/database/prisma";
import { buildRegistry } from "../../infrastructure/ai-providers/registry";
import type { AIProvider, AIResponse } from "../../infrastructure/ai-providers/types";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors";
import { logger } from "../../infrastructure/logging/logger";
import { getLessonForLearner } from "../learning/learning.service";
import { firstProvider, withFallback } from "./orchestrator";
import { reserveTutorSlot } from "./limits";
import { estimateCost, modelKey, parsePricing } from "./pricing";
import { moderateInput, moderateOutput, redact } from "./safety";
import { SUMMARY_PROMPT, checkSummary, summaryUserPrompt } from "./summary";
import { TEACHER_PROMPT, checkTeacherReply, prepareTeacherRequest, teacherUserPrompt } from "./teacher-assistant";
import { ensureTutorEnabled } from "./tutor-access";
import { requireLearnerPurpose } from "../schools/consent-policy";

const registry = buildRegistry();

const PROMPTS = {
  tutor: {
    name: "tutor",
    version: 1,
    template:
      "You are a kind tutor for a primary-school child. Use short, simple sentences. Stay on the lesson topic. Never ask for any personal information. If unsure, tell the child to ask a teacher or parent. Do not give answers to quiz questions.",
  },
  questions: {
    name: "question-generator",
    version: 1,
    template:
      'Write draft multiple-choice questions for the learning outcome. JSON shape: {"questions":[{"content":string,"options":string[],"correctIndex":number}]}',
  },
};

async function modelRecord(p: AIProvider) {
  const provider = await prisma.aiProvider.upsert({
    where: { providerName: p.name },
    create: { providerName: p.name },
    update: {},
  });
  return prisma.aiModel.upsert({
    where: { providerId_modelName: { providerId: provider.id, modelName: p.model } },
    create: { providerId: provider.id, modelName: p.model },
    update: {},
  });
}

const pricing = parsePricing(env.AI_PRICING_JSON);

async function logUsage(modelId: string, r: AIResponse) {
  const usage = { inputTokens: r.usage?.inputTokens ?? 0, outputTokens: r.usage?.outputTokens ?? 0 };
  const costEstimate = estimateCost(pricing, modelKey(r.provider, r.model), usage);
  await prisma.aiUsageLog.create({ data: { modelId, tokens: usage.inputTokens + usage.outputTokens, costEstimate } });
}

/**
 * JQ-611: every prompt used is stored by name and version, so an answer can be traced to the exact
 * wording. A stored version is never changed: if the wording in code differs, bump the version.
 */
const storedPrompts = new Set<string>();
async function ensurePromptVersion(p: { name: string; version: number; template: string }) {
  const key = `${p.name}@${p.version}`;
  if (storedPrompts.has(key)) return;
  await prisma.aiPromptVersion.createMany({
    data: [{ promptName: p.name, version: p.version, template: p.template }],
    skipDuplicates: true,
  });
  const stored = await prisma.aiPromptVersion.findUnique({
    where: { promptName_version: { promptName: p.name, version: p.version } },
  });
  if (stored && stored.template !== p.template) {
    logger.warn(`AI prompt ${key} was changed without a new version number. Bump the version.`);
  }
  storedPrompts.add(key);
}

export async function askTutor(user: { userId: string; displayName: string }, lessonId: string, question: string) {
  ensureTutorEnabled(env.AI_TUTOR_ENABLED);
  await requireLearnerPurpose(user.userId, "ai_tutor");
  const lesson = await getLessonForLearner(lessonId, user.userId);
  // JQ-610: check the question before it can reach any provider. Log the category only, never the text.
  const inputCheck = moderateInput(question);
  if (!inputCheck.allowed) {
    logger.warn("AI safety: tutor question blocked", { category: inputCheck.category });
    return { reply: inputCheck.message, provider: "safety" };
  }
  await ensurePromptVersion(PROMPTS.tutor);
  const primary = firstProvider(registry, env.AI_ROUTE_TUTOR);
  if (!primary) {
    throw new AppError(503, "AI_UNAVAILABLE", "The helper is not available right now. Please try again later.");
  }
  // JQ-611: reserve the turn BEFORE calling the provider, so parallel requests cannot pass the limit.
  const slotId = await reserveTutorSlot(
    {
      learnerId: user.userId,
      modelId: (await modelRecord(primary)).id,
      promptVersion: `tutor@${PROMPTS.tutor.version}`,
    },
    { perUser: env.AI_DAILY_LIMIT_PER_USER, platform: env.AI_DAILY_LIMIT_PLATFORM },
  );

  // Only lesson text and the redacted question leave the platform: no ids, no names.
  const { result, provider } = await withFallback(registry, env.AI_ROUTE_TUTOR, (p) =>
    p.generateText({
      systemPrompt: `${PROMPTS.tutor.template}\nLesson: ${lesson.title}\n${lesson.content}`,
      userPrompt: redact(question, [user.displayName]),
    }),
  ).catch(async (err: unknown) => {
    // A failed request must not use up the child's turns.
    await prisma.aiInteraction.delete({ where: { id: slotId } }).catch(() => undefined);
    throw err;
  });

  const model = await modelRecord(provider);
  await logUsage(model.id, result);
  // The reservation named the first provider; record the one that really answered (fallback).
  await prisma.aiInteraction.update({ where: { id: slotId }, data: { modelId: model.id } });
  const outputCheck = moderateOutput(result.content);
  if (!outputCheck.allowed) logger.warn("AI safety: tutor reply blocked", { category: outputCheck.category });
  const reply = outputCheck.allowed ? result.content : outputCheck.message;
  return { reply, provider: result.provider };
}

/**
 * JQ-608: a planning helper for teachers. No identifiable learner data is sent: the request is
 * cleaned of the names of every learner in the teacher's classrooms, emails and phone numbers, and
 * only the request and an optional lesson's own text go to the provider. The answer is returned to
 * the teacher and not stored. Counts against the same daily limits as the tutor.
 */
export async function askTeacherAssistant(
  teacher: { userId: string; displayName: string },
  input: { request: string; lessonId?: string },
) {
  const inputCheck = moderateInput(input.request);
  if (!inputCheck.allowed) {
    logger.warn("AI safety: teacher request blocked", { category: inputCheck.category });
    return { reply: inputCheck.message, provider: "safety" };
  }
  const learners = await prisma.classroomMember.findMany({
    where: {
      memberType: "LEARNER",
      classroom: { members: { some: { userId: teacher.userId, memberType: "TEACHER" } } },
    },
    select: { user: { select: { displayName: true } } },
  });
  const request = prepareTeacherRequest(input.request, [
    teacher.displayName,
    ...learners.map((l) => l.user.displayName),
  ]);
  if (!request)
    throw new AppError(400, "REQUEST_UNCLEAR", "Please describe the lesson or activity you need help with.");
  const lesson = input.lessonId
    ? await prisma.lesson.findUnique({ where: { id: input.lessonId }, select: { title: true, content: true } })
    : undefined;
  if (input.lessonId && !lesson) throw new AppError(404, "NOT_FOUND", "Lesson not found");

  await ensurePromptVersion(TEACHER_PROMPT);
  const primary = firstProvider(registry, env.AI_ROUTE_TUTOR);
  if (!primary)
    throw new AppError(503, "AI_UNAVAILABLE", "The assistant is not available right now. Please try again later.");
  const slotId = await reserveTutorSlot(
    {
      learnerId: teacher.userId,
      modelId: (await modelRecord(primary)).id,
      promptVersion: `${TEACHER_PROMPT.name}@${TEACHER_PROMPT.version}`,
      requestType: "TEACHER_ASSISTANT",
      limitMessage: "The assistant has reached today's limit. Please try again tomorrow.",
    },
    { perUser: env.AI_DAILY_LIMIT_PER_USER, platform: env.AI_DAILY_LIMIT_PLATFORM },
  );
  const { result, provider } = await withFallback(registry, env.AI_ROUTE_TUTOR, (p) =>
    p.generateText({
      systemPrompt: TEACHER_PROMPT.template,
      userPrompt: teacherUserPrompt(request, lesson ?? undefined),
    }),
  ).catch(async (err: unknown) => {
    await prisma.aiInteraction.delete({ where: { id: slotId } }).catch(() => undefined);
    throw err;
  });
  const model = await modelRecord(provider);
  await logUsage(model.id, result);
  await prisma.aiInteraction.update({ where: { id: slotId }, data: { modelId: model.id } });
  const checked = checkTeacherReply(result.content);
  if (!checked.ok) {
    logger.warn("AI safety: teacher assistant reply rejected", { category: checked.reason });
    throw new AppError(422, "REPLY_REJECTED", "The answer could not be used. Please try again.");
  }
  return { reply: checked.text, provider: result.provider };
}

const draftSchema = z.object({
  questions: z
    .array(
      z
        .object({
          content: z.string().min(5),
          options: z.array(z.string().min(1)).min(2).max(6),
          correctIndex: z.number().int().min(0),
        })
        .refine((q) => q.correctIndex < q.options.length, "correctIndex out of range"),
    )
    .min(1)
    .max(10),
});

/** Output is always saved as DRAFT. Nothing here can publish to learners. */
export async function generateQuestionDraft(outcomeId: string) {
  await ensurePromptVersion(PROMPTS.questions);
  const outcome = await prisma.learningOutcome.findUnique({ where: { id: outcomeId } });
  if (!outcome) throw new AppError(404, "NOT_FOUND", "Learning outcome not found");
  const { result, provider } = await withFallback(registry, env.AI_ROUTE_GENERATION, (p) =>
    p.generateStructured({ systemPrompt: PROMPTS.questions.template, userPrompt: outcome.description }, draftSchema),
  );
  const model = await modelRecord(provider);
  await logUsage(model.id, result);
  return prisma.aiGeneration.create({
    data: {
      modelId: model.id,
      promptVersion: `question-generator@${PROMPTS.questions.version}`,
      content: { outcomeId, ...result.data },
    },
  });
}

/**
 * JQ-607: summarise a lesson for a teacher to review. The result is always saved as DRAFT and nothing
 * here can show it to learners. A summary that fails the safety check is not saved.
 */
export async function generateLessonSummary(lessonId: string) {
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { title: true, content: true } });
  if (!lesson) throw new AppError(404, "NOT_FOUND", "Lesson not found");
  await ensurePromptVersion(SUMMARY_PROMPT);
  const { result, provider } = await withFallback(registry, env.AI_ROUTE_GENERATION, (p) =>
    p.generateText({ systemPrompt: SUMMARY_PROMPT.template, userPrompt: summaryUserPrompt(lesson) }),
  );
  const model = await modelRecord(provider);
  await logUsage(model.id, result);
  const checked = checkSummary(result.content);
  if (!checked.ok) {
    logger.warn("AI safety: lesson summary rejected", { category: checked.reason });
    throw new AppError(422, "SUMMARY_REJECTED", "The summary could not be used. Please try again.");
  }
  return prisma.aiGeneration.create({
    data: {
      modelId: model.id,
      promptVersion: `${SUMMARY_PROMPT.name}@${SUMMARY_PROMPT.version}`,
      content: { kind: "lesson-summary", lessonId, summary: checked.text },
    },
  });
}

export const listGenerations = () => prisma.aiGeneration.findMany({ orderBy: { createdAt: "desc" }, take: 50 });

export async function reviewGeneration(id: string, reviewerId: string, decision: "APPROVED" | "REJECTED") {
  return prisma.$transaction(async (tx) => {
    const changed = await tx.aiGeneration.updateMany({
      where: { id, status: { in: ["DRAFT", "IN_REVIEW"] } },
      data: { status: decision },
    });
    if (!changed.count) throw new AppError(409, "NOT_REVIEWABLE", "This draft cannot be reviewed");
    return tx.aiReview.create({ data: { generationId: id, reviewerId, decision } });
  });
}

/** JQ-611: tokens, estimated cost and calls per model, so the cost of each model is visible. */
export async function aiUsageReport(days: number) {
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await prisma.aiUsageLog.groupBy({
    by: ["modelId"],
    where: { createdAt: { gte: since } },
    _sum: { tokens: true, costEstimate: true },
    _count: { _all: true },
  });
  const models = await prisma.aiModel.findMany({
    where: { id: { in: rows.map((r) => r.modelId) } },
    include: { provider: true },
  });
  const byId = new Map(models.map((m) => [m.id, m]));
  const perModel = rows
    .map((r) => {
      const m = byId.get(r.modelId);
      const key = m ? modelKey(m.provider.providerName, m.modelName) : "unknown";
      return {
        model: key,
        calls: r._count._all,
        tokens: r._sum.tokens ?? 0,
        estimatedCostUsd: Number(r._sum.costEstimate ?? 0),
        priceSet: key in pricing,
      };
    })
    .sort((a, b) => b.estimatedCostUsd - a.estimatedCostUsd);
  return {
    days,
    limits: { perUserPerDay: env.AI_DAILY_LIMIT_PER_USER, platformPerDay: env.AI_DAILY_LIMIT_PLATFORM },
    totalEstimatedCostUsd: perModel.reduce((sum, m) => sum + m.estimatedCostUsd, 0),
    perModel,
  };
}
