export type Role = "LEARNER" | "TEACHER" | "PARENT" | "ADMIN";
export type MasteryLevel = "NOT_ENOUGH_EVIDENCE" | "DEVELOPING" | "PROFICIENT" | "MASTERED";
export interface SessionUser {
  id: string;
  displayName: string;
  roles: Role[];
  mustChangePassword: boolean;
}

export interface LessonView {
  id: string;
  title: string;
  content: string;
  outcome: { code: string; description: string };
  activities: ActivityView[];
}
export interface ActivityView {
  id: string;
  title: string;
  activityType: string;
  passMark: number;
  maxAttempts: number;
  xpReward: number;
  attempts: { id: string; status: string; result: { score: number; passed: boolean } | null }[];
  questions: QuestionView[];
}
/** Deliberately has no answer field. */
export interface QuestionView {
  id: string;
  questionType: string;
  content: string;
  options: { key: string; side: string | null; content: string }[];
  media:
    | { mediaType: "IMAGE"; contentType: string; altText: string; url: string }
    | { mediaType: "AUDIO"; contentType: string; transcript: string; url: string }
    | null;
}
export interface SubmitResult {
  score: number;
  passed: boolean;
  feedback: string;
  questions: { questionId: string; correct: boolean }[];
  xpAwarded: number;
  newBadges: string[];
  duplicate: boolean;
}
export interface LearnerReport {
  learner: { id: string; displayName: string };
  totalXp: number;
  level: string | null;
  nextLevel: { name: string; xpThreshold: number } | null;
  badges: { code: string; name: string; awardedAt: string }[];
  lessons: { id: string; title: string; status: string }[];
  mastery: { code: string; description: string; level: MasteryLevel; evidenceCount: number }[];
  results: {
    attemptId: string;
    activity: string;
    attemptNumber: number;
    score: number;
    passed: boolean;
    submittedAt: string;
  }[];
}
export interface CurriculumGrade {
  level: number;
  curriculumVersion: { name: string; version: string; sourceNote: string };
  learningAreas: {
    id: string;
    name: string;
    strands: {
      id: string;
      title: string;
      subStrands: {
        id: string;
        title: string;
        outcomes: { id: string; code: string; description: string; lessons: { id: string; title: string }[] }[];
      }[];
    }[];
  }[];
}

/** Safe to show without signing in: names only. */
export interface PublicOutline {
  sourceNote: string | null;
  grades: { level: number; learningAreas: { name: string; topics: string[] }[] }[];
}

/** JQ-505: a quest as the learner sees it. Progress is computed on the server. */
export interface QuestSummary {
  id: string;
  title: string;
  description: string;
  status: "ASSIGNED" | "COMPLETED";
  progress: { current: number; target: number; percent: number };
  rewardXp: number;
}

/** JQ-506: a badge as the learner sees it. Rules live in Badge.criteria; the server decides what is earned. */
export interface AchievementSummary {
  code: string;
  name: string;
  description: string;
  earned: boolean;
  awardedAt: string | null;
  progress: { current: number; target: number };
}
