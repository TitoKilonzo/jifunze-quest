import type { MasteryLevel } from "@jq/shared-types";

/**
 * Placeholder thresholds: confirm them with teachers before real use (JQ-507).
 * One quiz is never enough to claim mastery.
 */
export const MIN_EVIDENCE = 3;

export function calculateMastery(scores: number[]): MasteryLevel {
  if (scores.length < MIN_EVIDENCE) return "NOT_ENOUGH_EVIDENCE";
  const average = scores.reduce((a, b) => a + b, 0) / scores.length;
  if (average >= 80) return "MASTERED";
  if (average >= 60) return "PROFICIENT";
  return "DEVELOPING";
}
