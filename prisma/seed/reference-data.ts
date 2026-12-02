import type { Tx } from "../../apps/api/src/infrastructure/database/prisma";

/** Data every environment needs, demo or production. Safe to run any number of times. */
export const ROLE_NAMES = ["LEARNER", "TEACHER", "PARENT", "ADMIN"] as const;

export const LEVELS = [
  { name: "Explorer", xpThreshold: 0 },
  { name: "Pathfinder", xpThreshold: 50 },
  { name: "Trailblazer", xpThreshold: 150 },
];

export const BADGES = [
  { code: "FIRST_QUEST", name: "First Step", criteria: { type: "passed_activity", count: 1 } },
  { code: "PERFECT_SCORE", name: "Bright Star", criteria: { type: "score", value: 100 } },
];

export async function ensureReferenceData(db: Pick<Tx, "role" | "level" | "badge">) {
  for (const name of ROLE_NAMES) {
    await db.role.upsert({ where: { name }, create: { name }, update: {} });
  }
  // Existing rows are left alone, so an administrator's later edits are never overwritten.
  await db.level.createMany({ data: LEVELS, skipDuplicates: true });
  await db.badge.createMany({ data: BADGES, skipDuplicates: true });
}
