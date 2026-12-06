import { z } from "zod";

export const schoolIssuedIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/, "School ID may only use letters, numbers, hyphens, and underscores")
  .transform((value) => value.toUpperCase());

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).max(200).optional(),
    email: z.string().trim().min(1).max(200).optional(),
    password: z.string().min(1).max(200),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: "Email or school ID is required",
    path: ["identifier"],
  });

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80),
    email: z
      .string()
      .trim()
      .email()
      .max(200)
      .transform((email) => email.toLowerCase()),
    password: z.string().min(12).max(200),
    adultConfirmation: z.literal(true),
  })
  .strict();
export type RegistrationInput = z.infer<typeof registerSchema>;
export const MAX_CHILDREN_PER_PARENT = 6;
export const guardianAddChildSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60),
    gradeLevel: z.number().int().min(1).max(9),
    relationship: z.string().trim().min(2).max(40).default("Parent/guardian"),
    purposeDecisions: z
      .object({
        learning_progress: z.boolean(),
        assessment_results: z.boolean(),
        teacher_feedback: z.boolean(),
        ai_tutor: z.boolean(),
      })
      .strict(),
  })
  .strict();
export type GuardianAddChildInput = z.infer<typeof guardianAddChildSchema>;
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(12).max(200),
  })
  .strict();
export const adminUserCreateSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80),
    email: z
      .string()
      .trim()
      .email()
      .max(200)
      .transform((email) => email.toLowerCase())
      .optional(),
    schoolIssuedId: schoolIssuedIdSchema.optional(),
    role: z.enum(["LEARNER", "TEACHER", "PARENT", "ADMIN"]),
    temporaryPassword: z.string().min(12).max(200),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.role !== "LEARNER" && !data.email) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Email is required for adult accounts", path: ["email"] });
    }
    if (data.role === "LEARNER" && !data.email && !data.schoolIssuedId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a school-issued ID or an email for a learner account",
        path: ["schoolIssuedId"],
      });
    }
  });
export type AdminUserCreateInput = z.infer<typeof adminUserCreateSchema>;
export const schoolCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    code: z
      .string()
      .trim()
      .min(2)
      .max(32)
      .regex(/^[A-Za-z0-9-]+$/)
      .transform((code) => code.toUpperCase()),
  })
  .strict();
export type SchoolCreateInput = z.infer<typeof schoolCreateSchema>;
export const classroomCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    gradeLevel: z.number().int().min(1).max(9),
  })
  .strict();
export type ClassroomCreateInput = z.infer<typeof classroomCreateSchema>;
export const classroomEnrollmentSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(200)
      .transform((email) => email.toLowerCase())
      .optional(),
    schoolIssuedId: schoolIssuedIdSchema.optional(),
    memberType: z.enum(["LEARNER", "TEACHER"]),
  })
  .strict()
  .refine((data) => Boolean(data.email || data.schoolIssuedId), {
    message: "Email or school ID is required",
    path: ["email"],
  });
export type ClassroomEnrollmentInput = z.infer<typeof classroomEnrollmentSchema>;
export const notificationPreferenceSchema = z
  .object({
    inAppEnabled: z.boolean(),
    emailEnabled: z.boolean().optional(),
    assignmentAlerts: z.boolean().optional(),
    resultAlerts: z.boolean().optional(),
    erasureAlerts: z.boolean().optional(),
  })
  .strict();
export type NotificationPreferenceInput = z.infer<typeof notificationPreferenceSchema>;
export const contentReportSchema = z
  .object({
    contentType: z.enum(["LESSON", "ACTIVITY", "QUESTION"]),
    contentId: z.string().trim().min(1).max(64),
    reason: z.enum(["INCORRECT", "INAPPROPRIATE", "UNSAFE", "OTHER"]),
    details: z.string().trim().max(1000).optional(),
  })
  .strict();
export const contentReportModerationSchema = z
  .object({
    status: z.enum(["RESOLVED", "DISMISSED"]),
    moderationNote: z.string().trim().max(1000).optional(),
  })
  .strict();
export const practicalEvidenceSchema = z
  .object({
    outcomeId: z.string().trim().min(1).max(64),
    score: z.number().int().min(0).max(100),
    observation: z.string().trim().min(8).max(1000),
  })
  .strict();
export type PracticalEvidenceInput = z.infer<typeof practicalEvidenceSchema>;
export const forgotPasswordSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(200)
      .transform((email) => email.toLowerCase()),
  })
  .strict();
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export const resetPasswordSchema = z
  .object({
    token: z.string().min(32).max(128),
    newPassword: z.string().min(12).max(200),
  })
  .strict();
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

const id = z.string().min(1).max(64);
export const submitAttemptSchema = z.object({
  responses: z
    .array(
      z.object({
        questionId: id,
        answer: z.union([
          z.object({ choice: id }).strict(),
          z.object({ pairs: z.record(id, id) }).strict(),
          z.object({ order: z.array(id).min(2).max(20) }).strict(),
        ]),
      }),
    )
    .min(1)
    .max(100),
});
export type SubmittedResponse = z.infer<typeof submitAttemptSchema>["responses"][number];
export const CONSENT_PURPOSES = ["learning_progress", "assessment_results", "teacher_feedback", "ai_tutor"] as const;
export const consentPurposeSchema = z.enum(CONSENT_PURPOSES);
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];
export const liveQuizCreateSchema = z
  .object({
    classroomId: id,
    activityId: id,
  })
  .strict();
export type LiveQuizCreateInput = z.infer<typeof liveQuizCreateSchema>;

export const tutorSchema = z.object({ question: z.string().trim().min(2).max(300) });
export const generateSchema = z.object({ outcomeId: id });
export const summarizeSchema = z.object({ lessonId: id });
export const reviewSchema = z.object({ decision: z.enum(["APPROVED", "REJECTED"]) });
export const publishDraftsSchema = z.object({ version: z.string().trim().min(1).max(40) }).strict();
export const teacherAssistantSchema = z
  .object({
    request: z.string().trim().min(3).max(500),
    lessonId: id.optional(),
  })
  .strict();

// ---------- Curriculum import ----------
const text = z.string().trim().min(1);
const option = z.object({ key: text, content: text });
const unique = (values: string[]) => new Set(values).size === values.length;

const choiceQuestion = z.object({
  type: z.enum(["MULTIPLE_CHOICE", "TRUE_FALSE"]),
  content: text,
  options: z.array(option).min(2),
  answer: z.object({ correct: text }),
});
const matchingQuestion = z.object({
  type: z.literal("MATCHING"),
  content: text,
  options: z.array(option.extend({ side: z.enum(["PROMPT", "TARGET"]) })).min(4),
  answer: z.object({ pairs: z.record(z.string(), z.string()) }),
});
const orderingQuestion = z.object({
  type: z.literal("ORDERING"),
  content: text,
  options: z.array(option).min(2).max(20),
  answer: z.object({ order: z.array(text).min(2).max(20) }),
});
const imageQuestion = z.object({
  type: z.literal("IMAGE"),
  content: text,
  mediaAssetId: id,
  options: z.array(option).min(2),
  answer: z.object({ correct: text }),
});
const audioQuestion = z.object({
  type: z.literal("AUDIO"),
  content: text,
  mediaAssetId: id,
  options: z.array(option).min(2),
  answer: z.object({ correct: text }),
});

const question = z
  .discriminatedUnion("type", [
    choiceQuestion.extend({ type: z.literal("MULTIPLE_CHOICE") }),
    choiceQuestion.extend({ type: z.literal("TRUE_FALSE") }),
    matchingQuestion,
    orderingQuestion,
    imageQuestion,
    audioQuestion,
  ])
  .superRefine((q, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    if (!unique(q.options.map((o) => o.key))) fail("Option keys must be unique");
    if (q.type === "MATCHING") {
      const side = (s: string) => q.options.filter((o) => "side" in o && o.side === s).map((o) => o.key);
      const prompts = side("PROMPT"),
        targets = side("TARGET"),
        pairs = Object.entries(q.answer.pairs);
      if (
        pairs.length !== prompts.length ||
        !unique(pairs.map(([, t]) => t)) ||
        !pairs.every(([p, t]) => prompts.includes(p) && targets.includes(t))
      ) {
        fail("answer.pairs must map every PROMPT to a different TARGET");
      }
    } else if (q.type === "ORDERING") {
      const keys = q.options.map((o) => o.key);
      if (
        q.answer.order.length !== keys.length ||
        !unique(q.answer.order) ||
        !keys.every((key) => q.answer.order.includes(key))
      ) {
        fail("answer.order must contain every option key exactly once");
      }
    } else {
      if (!q.options.some((o) => o.key === q.answer.correct)) fail("answer.correct must be one of the option keys");
      if (q.type === "TRUE_FALSE" && q.options.length !== 2) fail("TRUE_FALSE needs exactly two options");
    }
  });

const activity = z
  .object({
    stableKey: z.string().trim().min(2).max(160).optional(),
    title: text,
    type: z.enum(["MATCHING", "MULTIPLE_CHOICE", "TRUE_FALSE", "ORDERING", "IMAGE", "AUDIO", "MIXED"]),
    passMark: z.number().int().min(1).max(100).default(70),
    maxAttempts: z.number().int().min(1).max(20).default(3),
    xpReward: z.number().int().min(0).max(1000).default(10),
    questions: z.array(question).min(1),
  })
  .superRefine((activity, ctx) => {
    if (activity.type !== "MIXED" && !activity.questions.every((q) => q.type === activity.type)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Every question must match the activity type" });
    }
  });

export const mediaUploadSchema = z.discriminatedUnion("mediaType", [
  z
    .object({
      mediaType: z.literal("IMAGE"),
      contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
      sizeBytes: z.number().int().min(1).max(5_000_000),
      altText: z.string().trim().min(1).max(500),
    })
    .strict(),
  z
    .object({
      mediaType: z.literal("AUDIO"),
      contentType: z.enum(["audio/mpeg", "audio/ogg", "audio/wav"]),
      sizeBytes: z.number().int().min(1).max(15_000_000),
      transcript: z.string().trim().min(1).max(10_000),
    })
    .strict(),
]);
export type MediaUploadInput = z.infer<typeof mediaUploadSchema>;
const lesson = z.object({ title: text, content: text, activities: z.array(activity).min(1) });
const outcome = z.object({ code: text, description: text, lessons: z.array(lesson).default([]) });
const subStrand = z.object({ code: text, title: text, outcomes: z.array(outcome).min(1) });
const strand = z.object({ code: text, title: text, subStrands: z.array(subStrand).min(1) });
const learningArea = z.object({ name: text, strands: z.array(strand).min(1) });
export const curriculumImportSchema = z.object({
  name: text,
  version: text,
  sourceNote: text, // where the content came from and whether it is verified
  grades: z
    .array(z.object({ level: z.number().int().min(1).max(9), learningAreas: z.array(learningArea).min(1) }))
    .min(1)
    .refine((g) => unique(g.map((x) => String(x.level))), "Each grade level may appear once"),
});
export type CurriculumImport = z.infer<typeof curriculumImportSchema>;

/** JQ-508: what a teacher may ask of a class. Same rule types as quests. */
export const challengeCriteriaSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("passed_activities"), count: z.number().int().min(1).max(100) }),
  z.object({ type: z.literal("completed_lessons"), count: z.number().int().min(1).max(100) }),
  z.object({ type: z.literal("xp_earned"), points: z.number().int().min(1).max(5000) }),
]);
export const challengeCreateSchema = z
  .object({
    classroomId: z.string().min(1).max(100),
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().min(3).max(500),
    criteria: challengeCriteriaSchema,
    rewardXp: z.number().int().min(0).max(100).default(0),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
  })
  .strict()
  .refine((c) => c.endsAt > c.startsAt, { message: "The end must be after the start", path: ["endsAt"] })
  .refine((c) => c.endsAt.getTime() - c.startsAt.getTime() <= 60 * 86_400_000, {
    message: "A challenge can last at most 60 days",
    path: ["endsAt"],
  });
export type ChallengeCreateInput = z.infer<typeof challengeCreateSchema>;

/** JQ-703: teacher classroom assignment input. */
export const assignmentCreateSchema = z
  .object({
    classroomId: z.string().trim().min(1).max(100),
    activityId: z.string().trim().min(1).max(100),
    title: z.string().trim().min(2).max(120),
    instructions: z.string().trim().max(500).optional(),
    dueAt: z.coerce.date(),
  })
  .strict();
export type AssignmentCreateInput = z.infer<typeof assignmentCreateSchema>;

/** JQ-409: teacher extra-try grant input. */
export const retakeGrantSchema = z
  .object({
    activityId: z.string().trim().min(1).max(100),
    extraTries: z.number().int().min(1).max(5).default(1),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();
export type RetakeGrantInput = z.infer<typeof retakeGrantSchema>;

/** JQ-107: paginated admin user search query. */
export const adminUserListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    role: z.enum(["LEARNER", "TEACHER", "PARENT", "ADMIN"]).optional(),
    status: z.enum(["ACTIVE", "DISABLED"]).optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>;

/** JQ-509: opt-in pseudonymous leaderboard preference. */
export const leaderboardPreferenceSchema = z
  .object({
    optedIn: z.boolean(),
    alias: z
      .string()
      .trim()
      .min(2)
      .max(24)
      .regex(/^[A-Za-z0-9 _-]+$/, "Nickname may use letters, numbers, spaces, hyphens, and underscores only")
      .optional(),
  })
  .strict();
export type LeaderboardPreferenceInput = z.infer<typeof leaderboardPreferenceSchema>;

/** B-02 / T-10: simplified public contact submission (Name, Phone, Message + honeypot). */
export const contactMessageSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    phone: z
      .string()
      .trim()
      .min(7)
      .max(25)
      .regex(/^[+0-9()\s-]+$/, "Enter a valid phone number"),
    message: z.string().trim().min(10).max(1000),
    website: z.string().max(0, "Invalid submission").optional(),
  })
  .strict();
export type ContactMessageInput = z.infer<typeof contactMessageSchema>;

export const contactMessageStatusSchema = z
  .object({
    status: z.enum(["REVIEWED", "ARCHIVED"]),
  })
  .strict();

/** B-06 / JQ-805: append-only guardian consent recording with granular scope & policy version. */
export const guardianConsentSchema = z
  .object({
    purposeDecisions: z
      .object({
        learning_progress: z.boolean(),
        assessment_results: z.boolean(),
        teacher_feedback: z.boolean(),
        ai_tutor: z.boolean(),
      })
      .strict(),
    policyVersion: z.string().trim().min(1).max(32).optional(),
    consentNote: z.string().trim().max(300).optional(),
  })
  .strict();
export type GuardianConsentInput = z.infer<typeof guardianConsentSchema>;

/** B-03 / T-05: admin review action for child data erasure requests. */
export const erasureReviewSchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED", "COMPLETED"]),
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status === "REJECTED" && (!data.reason || data.reason.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide a short reason when rejecting an erasure request",
        path: ["reason"],
      });
    }
  });
export type ErasureReviewInput = z.infer<typeof erasureReviewSchema>;

/** B-04 / T-06: user activation/deactivation and curriculum lifecycle schemas. */
export const userStatusUpdateSchema = z
  .object({
    status: z.enum(["ACTIVE", "DISABLED"]),
  })
  .strict();

export const lessonReviewSchema = z
  .object({
    decision: z.enum(["APPROVED", "REJECTED"]),
    reviewNote: z.string().trim().max(500).optional(),
  })
  .strict();
export type LessonReviewInput = z.infer<typeof lessonReviewSchema>;

export const curriculumDraftEditSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    content: z.string().trim().min(10).max(20000),
  })
  .strict();

export const curriculumCloneSchema = z
  .object({
    version: z.string().trim().min(1).max(40),
    sourceNote: z.string().trim().min(3).max(500).optional(),
  })
  .strict();

/** B-07 / T-01: shared list pagination & search query. */
export const listPaginationQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
export type ListPaginationQuery = z.infer<typeof listPaginationQuerySchema>;
