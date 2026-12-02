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

/** JQ-508: a classroom challenge as a learner sees it. Progress counts only work done inside the challenge dates. */
export interface LearnerChallenge {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  state: "UPCOMING" | "ACTIVE" | "ENDED";
  completed: boolean;
  completedAt: string | null;
  progress: { current: number; target: number; percent: number };
  rewardXp: number;
}

/** JQ-508: a challenge in a teacher's list, with how many learners finished it. */
export interface TeacherChallenge {
  id: string;
  title: string;
  description: string;
  rewardXp: number;
  startsAt: string;
  endsAt: string;
  state: "UPCOMING" | "ACTIVE" | "ENDED";
  completedCount: number;
  learnerCount: number;
}

export interface ChallengeResults {
  challenge: Pick<TeacherChallenge, "id" | "title" | "description" | "startsAt" | "endsAt" | "state">;
  learners: {
    learnerId: string;
    displayName: string;
    completed: boolean;
    completedAt: string | null;
    progress: { current: number; target: number; percent: number } | null;
  }[];
}

/** JQ-703: classroom assignment types. */
export interface AssignableActivity {
  id: string;
  title: string;
  lessonId: string;
  lessonTitle: string;
  gradeLevel: number;
  subjectName: string;
}

export interface TeacherAssignment {
  id: string;
  classroomId: string;
  classroomName: string;
  gradeLevel: number;
  activityId: string;
  activityTitle: string;
  lessonId: string;
  lessonTitle: string;
  title: string;
  instructions: string | null;
  dueAt: string;
  createdAt: string;
  completedCount: number;
  learnerCount: number;
}

export interface LearnerAssignment {
  id: string;
  classroomName: string;
  title: string;
  instructions: string | null;
  dueAt: string;
  activityId: string;
  activityTitle: string;
  lessonId: string;
  lessonTitle: string;
  status: "COMPLETED" | "DUE" | "OVERDUE";
  bestScore: number | null;
}

/** JQ-409: teacher retake allowance and history. */
export interface RetakeGrantRecord {
  id: string;
  extraTries: number;
  reason: string;
  createdAt: string;
  grantedByName: string;
}

export interface LearnerRetakeSummary {
  activityId: string;
  activityTitle: string;
  lessonTitle: string;
  attemptsUsed: number;
  baseMaxAttempts: number;
  extraTries: number;
  effectiveMaxAttempts: number;
  passed: boolean;
  grants: RetakeGrantRecord[];
}
