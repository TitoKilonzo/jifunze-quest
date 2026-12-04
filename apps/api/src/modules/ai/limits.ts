import { prisma } from "../../infrastructure/database/prisma";
import { AppError } from "../../shared/errors";

import { isOverLimit, type AiLimits } from "./limit-rules";

export { isOverLimit } from "./limit-rules";
export type { AiLimits, AiCounts } from "./limit-rules";

/** One fixed number so every API instance takes the same database lock. */
const AI_LIMIT_LOCK = 611_001;
const DAY_MS = 86_400_000;

/**
 * JQ-611: HARD daily limits.
 * The old check counted first and saved the record after the provider answered, so several
 * requests sent at once all saw "under the limit". Now the slot is reserved BEFORE the provider
 * is called, inside one transaction that holds a database lock. The next request waits for the
 * lock, then sees the reservation in its count. Returns the reservation id; the caller deletes
 * it if the provider fails so a failed request does not use up a child's turns.
 */
export async function reserveTutorSlot(
  input: {
    learnerId: string;
    modelId: string;
    promptVersion: string;
    requestType?: "TUTOR" | "TEACHER_ASSISTANT";
    limitMessage?: string;
  },
  limits: AiLimits,
): Promise<string> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AI_LIMIT_LOCK}::bigint)`;
    const since = new Date(Date.now() - DAY_MS);
    const [mine, tutorAll, generations] = await Promise.all([
      tx.aiInteraction.count({ where: { learnerId: input.learnerId, createdAt: { gte: since } } }),
      tx.aiInteraction.count({ where: { createdAt: { gte: since } } }),
      tx.aiGeneration.count({ where: { createdAt: { gte: since } } }),
    ]);
    if (isOverLimit({ mine, all: tutorAll + generations }, limits)) {
      throw new AppError(
        429,
        "AI_LIMIT",
        input.limitMessage ?? "The helper has reached today's limit. Please ask your teacher.",
      );
    }
    const slot = await tx.aiInteraction.create({
      data: {
        learnerId: input.learnerId,
        modelId: input.modelId,
        requestType: input.requestType ?? "TUTOR",
        promptVersion: input.promptVersion,
      },
      select: { id: true },
    });
    return slot.id;
  });
}
