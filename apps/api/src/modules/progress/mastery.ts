import type { MasteryLevel } from "@jq/shared-types";

/**
 * Agreed mastery rules (JQ-507, documented in docs/curriculum/MASTERY_RULES.md).
 * One quiz is never enough to claim mastery.
 */
export const MIN_EVIDENCE = 3;
export const PROFICIENT_THRESHOLD = 60;
export const MASTERED_THRESHOLD = 80;

export function calculateMastery(scores: number[]): MasteryLevel {
  if (scores.length < MIN_EVIDENCE) return "NOT_ENOUGH_EVIDENCE";
  const average = scores.reduce((a, b) => a + b, 0) / scores.length;
  if (average >= MASTERED_THRESHOLD) return "MASTERED";
  if (average >= PROFICIENT_THRESHOLD) return "PROFICIENT";
  return "DEVELOPING";
}
