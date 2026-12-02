import { evaluateQuest, type LearnerStats, type QuestProgress } from "./quests";

/** JQ-508 rules that need no database, so they are easy to test. */
export type ChallengeState = "UPCOMING" | "ACTIVE" | "ENDED";

export function challengeState(now: Date, startsAt: Date, endsAt: Date): ChallengeState {
  if (now < startsAt) return "UPCOMING";
  if (now > endsAt) return "ENDED";
  return "ACTIVE";
}

/** Progress is measured only inside the challenge window, and never past its end. */
export function windowEnd(now: Date, endsAt: Date): Date {
  return now < endsAt ? now : endsAt;
}

/** A challenge can only be completed while it is running. */
export function canComplete(progress: QuestProgress | null, now: Date, startsAt: Date, endsAt: Date): boolean {
  return Boolean(progress?.complete) && challengeState(now, startsAt, endsAt) === "ACTIVE";
}

export function challengeProgress(criteria: unknown, stats: LearnerStats): QuestProgress | null {
  return evaluateQuest(criteria, stats);
}
