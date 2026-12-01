import { z } from "zod";
import { prisma } from "../../infrastructure/database/prisma";
import { buildRegistry } from "../../infrastructure/ai-providers/registry";
import type { AIProvider, AIResponse } from "../../infrastructure/ai-providers/types";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors";
import { getLessonForLearner } from "../learning/learning.service";
import { withFallback } from "./orchestrator";
import { moderateInput, moderateOutput, redact } from "./safety";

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

async function logUsage(modelId: string, r: AIResponse) {
  const tokens = (r.usage?.inputTokens ?? 0) + (r.usage?.outputTokens ?? 0);
  await prisma.aiUsageLog.create({ data: { modelId, tokens } }); // cost estimate: JQ-611
}

export async function askTutor(user: { userId: string; displayName: string }, lessonId: string, question: string) {
  const lesson = await getLessonForLearner(lessonId, user.userId);
  // JQ-610: check the question before it can reach any provider. Log the category only, never the text.
  const inputCheck = moderateInput(question);
  if (!inputCheck.allowed) {
    console.warn(`[ai-safety] tutor input blocked: ${inputCheck.category}`);
    return { reply: inputCheck.message, provider: "safety" };
  }
  const since = new Date(Date.now() - 86_400_000);
  // Soft limits: parallel requests can overshoot slightly (JQ-611).
  const [mine, all] = await Promise.all([
    prisma.aiInteraction.count({ where: { learnerId: user.userId, createdAt: { gte: since } } }),
    prisma.aiUsageLog.count({ where: { createdAt: { gte: since } } }),
  ]);
  if (mine >= env.AI_DAILY_LIMIT_PER_USER || all >= env.AI_DAILY_LIMIT_PLATFORM) {
    throw new AppError(429, "AI_LIMIT", "The helper has reached today's limit. Please ask your teacher.");
  }

  // Only lesson text and the redacted question leave the platform: no ids, no names.
  const { result, provider } = await withFallback(registry, env.AI_ROUTE_TUTOR, (p) =>
    p.generateText({
      systemPrompt: `${PROMPTS.tutor.template}\nLesson: ${lesson.title}\n${lesson.content}`,
      userPrompt: redact(question, [user.displayName]),
    }),
  );

  const model = await modelRecord(provider);
  await logUsage(model.id, result);
  await prisma.aiInteraction.create({
    data: {
      learnerId: user.userId,
      modelId: model.id,
      requestType: "TUTOR",
      promptVersion: `tutor@${PROMPTS.tutor.version}`,
    },
  });
  const outputCheck = moderateOutput(result.content);
  if (!outputCheck.allowed) console.warn(`[ai-safety] tutor output blocked: ${outputCheck.category}`);
  const reply = outputCheck.allowed ? result.content : outputCheck.message;
  return { reply, provider: result.provider };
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
