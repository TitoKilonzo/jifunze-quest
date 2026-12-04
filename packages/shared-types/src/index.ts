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
  newQuests: string[];
  newChallenges: string[];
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

export type LiveQuizStatus = "LOBBY" | "ACTIVE" | "FINISHED";

export interface LiveQuizListItem {
  id: string;
  classroomName: string;
  activityTitle: string;
  status: LiveQuizStatus;
  participantCount: number;
  joined: boolean;
}

export interface LiveQuizLeaderboardEntry {
  rank: number;
  player: string;
  score: number;
  submittedAt: string;
}

export interface LiveQuizSnapshot {
  id: string;
  classroomName: string;
  activityTitle: string;
  status: LiveQuizStatus;
  participantCount: number;
  submittedCount: number;
  ownScore: number | null;
  ownSubmittedAt: string | null;
  questions?: QuestionView[];
  leaderboard?: LiveQuizLeaderboardEntry[];
}

export interface TeacherLiveQuizListItem extends LiveQuizListItem {
  createdAt: string;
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

/** JQ-107: paginated admin user directory (never includes passwordHash). */
export interface AdminUserListItem {
  id: string;
  displayName: string;
  email: string | null;
  schoolIssuedId: string | null;
  status: "ACTIVE" | "DISABLED";
  mustChangePassword: boolean;
  erasedAt: string | null;
  roles: Role[];
  createdAt: string;
}

export interface AdminUserListResponse {
  users: AdminUserListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminLessonReviewItem {
  id: string;
  title: string;
  content: string;
  version: { name: string; version: string };
  gradeLevel: number;
  learningArea: string;
  strand: string;
  subStrand: string;
  outcome: { code: string; description: string };
  activityCount: number;
  latestReview: {
    decision: "APPROVED" | "REJECTED";
    notes: string | null;
    createdAt: string;
    reviewer: { displayName: string };
  } | null;
}

export interface CurriculumApprovalSummary {
  totalLessons: number;
  approvedLessons: number;
  rejectedLessons: number;
  pendingLessons: number;
}

/** JQ-509: opt-in leaderboard with pseudonyms only and no performance details. */
export interface LeaderboardEntry {
  rank: number;
  alias: string;
  totalXp: number;
  level: string | null;
  isYou: boolean;
}

export interface LeaderboardView {
  optedIn: boolean;
  alias: string | null;
  scopeLabel: string;
  entries: LeaderboardEntry[];
}

/** B-07 / T-01: shared pagination metadata. */
export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** K-01: graded attempt answer review payload (never includes unanswered answer keys). */
export interface AttemptResultView {
  attemptId: string;
  attemptNumber: number;
  activityId: string;
  activityTitle: string;
  score: number;
  passed: boolean;
  feedback: string;
  submittedAt: string;
  questions: {
    questionId: string;
    content: string;
    questionType: string;
    options: { key: string; side: string | null; content: string }[];
    response: unknown;
    isCorrect: boolean;
  }[];
}

/** JQ-710 / B-02 / T-10: site contact message admin view. */
export interface ContactMessageRecord {
  id: string;
  name: string;
  phone: string;
  senderRole?: string | null;
  topic?: string | null;
  message: string;
  status: "OPEN" | "REVIEWED" | "ARCHIVED";
  retentionExpiresAt: string;
  createdAt: string;
  reviewedAt: string | null;
}

/** B-06: append-only guardian consent record. */
export interface ConsentRecordItem {
  id: string;
  purpose: string;
  policyVersion: string;
  granted: boolean;
  note: string | null;
  recordedAt: string;
}

/** B-03 / T-05: tracked child erasure request. */
export interface ErasureRequestRecord {
  id: string;
  guardianId: string;
  guardianName: string;
  guardianEmail: string | null;
  learnerId: string;
  learnerName: string;
  learnerSchoolId: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "COMPLETED";
  reason: string | null;
  reviewedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

/** B-04 / T-06: admin media asset list item. */
export interface AdminMediaItem {
  id: string;
  mediaType: "IMAGE" | "AUDIO";
  contentType: string;
  sizeBytes: number;
  altText: string | null;
  transcript: string | null;
  status: "PENDING" | "READY";
  createdAt: string;
  questionCount: number;
}

/** JQ-208 / N-01: admin per-lesson review item. */
export interface AdminLessonReviewItem {
  id: string;
  title: string;
  content?: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  reviewNote: string | null;
  reviewedAt: string | null;
  outcomeCode: string;
  learningArea: string;
  gradeLevel: number;
  versionId: string;
  versionName: string;
  versionNumber: string;
  versionStatus: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}

/** JQ-805 / B-06: guardian child link with consent state & history. */
export interface GuardianChildSummary {
  relationship: string;
  consentGranted: boolean;
  consentRecordedAt: string | null;
  consentNote: string | null;
  policyVersion?: string | null;
  consentHistory?: ConsentRecordItem[];
  latestErasureRequest?: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED" | "COMPLETED";
    reason: string | null;
    createdAt: string;
  } | null;
  learner: {
    id: string;
    displayName: string;
    schoolIssuedId: string | null;
  };
}
