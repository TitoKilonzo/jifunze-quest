import { describe, expect, it, vi } from "vitest";
import { scoreActivity, scoreQuestion, type ScorableQuestion } from "../src/modules/assessments/scoring";
import {
  calculateMastery,
  MASTERED_THRESHOLD,
  MIN_EVIDENCE,
  PROFICIENT_THRESHOLD,
} from "../src/modules/progress/mastery";
import { withFallback } from "../src/modules/ai/orchestrator";
import { redact, asksForPersonalInfo } from "../src/modules/ai/safety";
import { MockProvider } from "../src/infrastructure/ai-providers/mock";
import { OpenAICompatibleProvider } from "../src/infrastructure/ai-providers/openai-compatible";
import { buildRegistry } from "../src/infrastructure/ai-providers/registry";
import type { AIProvider } from "../src/infrastructure/ai-providers/types";
import {
  adminUserCreateSchema,
  adminUserListQuerySchema,
  assignmentCreateSchema,
  changePasswordSchema,
  classroomCreateSchema,
  classroomEnrollmentSchema,
  contactMessageSchema,
  contactMessageStatusSchema,
  contentReportModerationSchema,
  contentReportSchema,
  curriculumCloneSchema,
  curriculumImportSchema,
  erasureReviewSchema,
  forgotPasswordSchema,
  guardianConsentSchema,
  leaderboardPreferenceSchema,
  lessonReviewSchema,
  listPaginationQuerySchema,
  loginSchema,
  liveQuizCreateSchema,
  mediaUploadSchema,
  notificationPreferenceSchema,
  registerSchema,
  resetPasswordSchema,
  retakeGrantSchema,
  schoolCreateSchema,
  userStatusUpdateSchema,
} from "@jq/validation";
import { parseWebOrigins } from "../src/config/web-origins";
import { buildStableActivityKey } from "../src/modules/curriculum/curriculum.service";
import { isValidMediaSignature } from "../src/modules/media/media.service";

describe("web origin configuration", () => {
  it("trims whitespace and trailing slashes from configured origins", () => {
    expect(parseWebOrigins(" https://jifunze-quest.onrender.com/ , http://localhost:5173/ ")).toEqual([
      "https://jifunze-quest.onrender.com",
      "http://localhost:5173",
    ]);
  });
});

describe("admin account validation", () => {
  const valid = {
    displayName: "  Teacher Demo ",
    email: "  TEACHER@EXAMPLE.COM ",
    role: "TEACHER",
    temporaryPassword: "A secure temporary password",
  };

  it("normalizes the email and accepts a temporary password", () => {
    expect(adminUserCreateSchema.parse(valid)).toMatchObject({ email: "teacher@example.com", role: "TEACHER" });
    expect(adminUserCreateSchema.safeParse({ ...valid, role: "UNKNOWN" }).success).toBe(false);
    expect(adminUserCreateSchema.safeParse({ ...valid, temporaryPassword: "short" }).success).toBe(false);
  });

  it("requires a strong new password", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "temporary", newPassword: "short" }).success).toBe(false);
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "temporary",
        newPassword: "A sufficiently long password",
        extra: "not allowed",
      }).success,
    ).toBe(false);
  });
});

describe("school management validation", () => {
  it("normalizes school codes and enrollment emails and bounds grade levels", () => {
    expect(schoolCreateSchema.parse({ name: " Demo School ", code: " demo-1 " })).toEqual({
      name: "Demo School",
      code: "DEMO-1",
    });
    expect(classroomCreateSchema.safeParse({ name: "Blue", gradeLevel: 10 }).success).toBe(false);
    expect(classroomEnrollmentSchema.parse({ email: " LEARNER@example.com ", memberType: "LEARNER" }).email).toBe(
      "learner@example.com",
    );
    expect(
      classroomEnrollmentSchema.parse({ schoolIssuedId: " jq-g1-009 ", memberType: "LEARNER" }).schoolIssuedId,
    ).toBe("JQ-G1-009");
    expect(classroomEnrollmentSchema.safeParse({ memberType: "LEARNER" }).success).toBe(false);
  });
});

describe("learner ID sign-in, assignments, and retake validation", () => {
  it("accepts school-issued IDs for learners without email and identifier login", () => {
    expect(
      adminUserCreateSchema.parse({
        displayName: "Wanjiku Pupil",
        schoolIssuedId: " jq-g1-002 ",
        role: "LEARNER",
        temporaryPassword: "A secure temporary password",
      }),
    ).toMatchObject({ schoolIssuedId: "JQ-G1-002", role: "LEARNER" });

    expect(
      adminUserCreateSchema.safeParse({
        displayName: "Teacher No Email",
        schoolIssuedId: "JQ-T-001",
        role: "TEACHER",
        temporaryPassword: "A secure temporary password",
      }).success,
    ).toBe(false);

    expect(loginSchema.parse({ identifier: " jq-g1-001 ", password: "Jifunze@123" }).identifier).toBe("jq-g1-001");
    expect(loginSchema.parse({ email: " learner@jifunze.ac.ke ", password: "Jifunze@123" }).email).toBe(
      "learner@jifunze.ac.ke",
    );
    expect(loginSchema.safeParse({ password: "Jifunze@123" }).success).toBe(false);
  });

  it("validates classroom assignments and extra retake grants", () => {
    expect(
      assignmentCreateSchema.parse({
        classroomId: "class-1",
        activityId: "act-1",
        title: "Week 1 Addition",
        dueAt: "2026-12-10T10:00:00.000Z",
      }),
    ).toMatchObject({ classroomId: "class-1", activityId: "act-1", title: "Week 1 Addition" });
    expect(
      assignmentCreateSchema.safeParse({
        classroomId: "class-1",
        activityId: "act-1",
        title: "A",
        dueAt: "not-a-date",
      }).success,
    ).toBe(false);

    expect(
      retakeGrantSchema.parse({
        activityId: "act-1",
        extraTries: 2,
        reason: "Practised after class",
      }),
    ).toMatchObject({ activityId: "act-1", extraTries: 2 });
    expect(
      retakeGrantSchema.safeParse({
        activityId: "act-1",
        extraTries: 10,
        reason: "Too many",
      }).success,
    ).toBe(false);
  });
});

describe("live classroom quiz validation", () => {
  it("accepts only a classroom and published activity reference", () => {
    expect(liveQuizCreateSchema.parse({ classroomId: "class-1", activityId: "activity-1" })).toEqual({
      classroomId: "class-1",
      activityId: "activity-1",
    });
    expect(liveQuizCreateSchema.safeParse({ classroomId: "class-1" }).success).toBe(false);
    expect(
      liveQuizCreateSchema.safeParse({ classroomId: "class-1", activityId: "activity-1", rewardXp: 100 }).success,
    ).toBe(false);
  });
});

describe("notification preference validation", () => {
  it("accepts channel and event alert toggles and rejects unknown fields", () => {
    expect(
      notificationPreferenceSchema.parse({
        inAppEnabled: true,
        emailEnabled: true,
        assignmentAlerts: true,
        resultAlerts: false,
        erasureAlerts: true,
      }),
    ).toEqual({
      inAppEnabled: true,
      emailEnabled: true,
      assignmentAlerts: true,
      resultAlerts: false,
      erasureAlerts: true,
    });
    expect(notificationPreferenceSchema.safeParse({ inAppEnabled: true, unknownFlag: true }).success).toBe(false);
  });
});

describe("content report validation", () => {
  it("only accepts supported content and moderation actions", () => {
    expect(
      contentReportSchema.safeParse({
        contentType: "LESSON",
        contentId: "lesson-1",
        reason: "UNSAFE",
        details: "This needs review.",
      }).success,
    ).toBe(true);
    expect(
      contentReportSchema.safeParse({
        contentType: "USER",
        contentId: "user-1",
        reason: "UNSAFE",
      }).success,
    ).toBe(false);
    expect(contentReportModerationSchema.safeParse({ status: "OPEN" }).success).toBe(false);
  });
});

describe("account registration validation", () => {
  const valid = {
    displayName: "  Amani Guardian ",
    email: "  GUARDIAN@EXAMPLE.COM ",
    password: "A secure password",
    adultConfirmation: true,
  };

  it("normalizes the name and email and requires an adult parent account", () => {
    expect(registerSchema.parse(valid)).toMatchObject({
      displayName: "Amani Guardian",
      email: "guardian@example.com",
    });
    expect(registerSchema.safeParse({ ...valid, adultConfirmation: false }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(false);
  });

  it("requires a 12-character password", () => {
    expect(registerSchema.safeParse({ ...valid, password: "too-short" }).success).toBe(false);
  });
});

describe("password reset validation", () => {
  it("normalizes reset-request emails and requires a strong password and token", () => {
    expect(forgotPasswordSchema.parse({ email: "  USER@EXAMPLE.COM " })).toEqual({ email: "user@example.com" });
    expect(forgotPasswordSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: "x".repeat(43), newPassword: "A secure new password" }).success).toBe(
      true,
    );
    expect(resetPasswordSchema.safeParse({ token: "short", newPassword: "A secure new password" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: "x".repeat(43), newPassword: "too short" }).success).toBe(false);
  });
});

describe("media validation", () => {
  const withQuestion = (activityType: string, question: object) => ({
    name: "Test",
    version: "1",
    sourceNote: "Unit test",
    grades: [
      {
        level: 1,
        learningAreas: [
          {
            name: "Area",
            strands: [
              {
                code: "S",
                title: "Strand",
                subStrands: [
                  {
                    code: "SS",
                    title: "Sub strand",
                    outcomes: [
                      {
                        code: "O",
                        description: "Outcome",
                        lessons: [
                          {
                            title: "Lesson",
                            content: "Content",
                            activities: [{ title: "Activity", type: activityType, questions: [question] }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });

  it("requires size limits and accessible metadata for each media type", () => {
    expect(
      mediaUploadSchema.safeParse({
        mediaType: "IMAGE",
        contentType: "image/png",
        sizeBytes: 100,
        altText: "A child planting a seed",
      }).success,
    ).toBe(true);
    expect(
      mediaUploadSchema.safeParse({
        mediaType: "IMAGE",
        contentType: "image/svg+xml",
        sizeBytes: 100,
        altText: "A diagram",
      }).success,
    ).toBe(false);
    expect(
      mediaUploadSchema.safeParse({
        mediaType: "AUDIO",
        contentType: "audio/ogg",
        sizeBytes: 100,
        transcript: "A spoken question.",
      }).success,
    ).toBe(true);
    expect(
      mediaUploadSchema.safeParse({
        mediaType: "AUDIO",
        contentType: "audio/mpeg",
        sizeBytes: 15_000_001,
        transcript: "A spoken question.",
      }).success,
    ).toBe(false);
    expect(isValidMediaSignature("image/png", Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
    expect(isValidMediaSignature("image/png", Buffer.from("<svg></svg>"))).toBe(false);
  });

  it("accepts ordering questions and requires each answer key once", () => {
    const ordering = {
      type: "ORDERING",
      content: "Put them in order",
      options: [
        { key: "first", content: "First" },
        { key: "second", content: "Second" },
      ],
      answer: { order: ["first", "second"] },
    };
    expect(curriculumImportSchema.safeParse(withQuestion("ORDERING", ordering)).success).toBe(true);
    expect(
      curriculumImportSchema.safeParse(withQuestion("ORDERING", { ...ordering, answer: { order: ["first", "first"] } }))
        .success,
    ).toBe(false);
    const image = {
      type: "IMAGE",
      content: "What is shown?",
      mediaAssetId: "asset-1",
      options: [
        { key: "a", content: "A tree" },
        { key: "b", content: "A bird" },
      ],
      answer: { correct: "a" },
    };
    expect(curriculumImportSchema.safeParse(withQuestion("IMAGE", image)).success).toBe(true);
    expect(curriculumImportSchema.safeParse(withQuestion("AUDIO", { ...image, type: "AUDIO" })).success).toBe(true);
  });
});

const matching: ScorableQuestion = {
  id: "m",
  questionType: "MATCHING",
  answerKey: { pairs: { p1: "t1", p2: "t2" } },
  options: [
    { key: "p1", side: "PROMPT" },
    { key: "p2", side: "PROMPT" },
    { key: "t1", side: "TARGET" },
    { key: "t2", side: "TARGET" },
  ],
};

describe("scoring", () => {
  it("scores matching questions", () => {
    expect(scoreQuestion(matching, { pairs: { p1: "t1", p2: "t2" } })).toBe(1);
    expect(scoreQuestion(matching, { pairs: { p1: "t2", p2: "t1" } })).toBe(0);
  });
  it("rejects reused targets and missing pairs", () => {
    expect(() => scoreQuestion(matching, { pairs: { p1: "t1", p2: "t1" } })).toThrow();
    expect(() => scoreQuestion(matching, { pairs: { p1: "t1" } })).toThrow();
  });
  it("requires every question to be answered", () => {
    expect(() => scoreActivity([matching], new Map())).toThrow();
  });
  it("scores ordering and image/audio choice questions on the server", () => {
    const ordering: ScorableQuestion = {
      id: "o",
      questionType: "ORDERING",
      answerKey: { order: ["first", "second", "third"] },
      options: [
        { key: "first", side: null },
        { key: "second", side: null },
        { key: "third", side: null },
      ],
    };
    const image: ScorableQuestion = {
      id: "i",
      questionType: "IMAGE",
      answerKey: { correct: "a" },
      options: [
        { key: "a", side: null },
        { key: "b", side: null },
      ],
    };
    const audio = { ...image, id: "a", questionType: "AUDIO" };
    expect(scoreQuestion(ordering, { order: ["first", "second", "third"] })).toBe(1);
    expect(scoreQuestion(ordering, { order: ["third", "second", "first"] })).toBeCloseTo(1 / 3);
    expect(() => scoreQuestion(ordering, { order: ["first", "first", "third"] })).toThrow();
    expect(scoreQuestion(image, { choice: "a" })).toBe(1);
    expect(scoreQuestion(audio, { choice: "b" })).toBe(0);
  });
});

describe("mastery (JQ-507)", () => {
  it("needs several pieces of evidence and enforces documented boundary averages", () => {
    expect(MIN_EVIDENCE).toBe(3);
    expect(PROFICIENT_THRESHOLD).toBe(60);
    expect(MASTERED_THRESHOLD).toBe(80);
    expect(calculateMastery([100, 100])).toBe("NOT_ENOUGH_EVIDENCE");
    expect(calculateMastery([59, 60, 60])).toBe("DEVELOPING");
    expect(calculateMastery([60, 60, 60])).toBe("PROFICIENT");
    expect(calculateMastery([79, 80, 80])).toBe("PROFICIENT");
    expect(calculateMastery([100, 90, 80])).toBe("MASTERED");
    expect(calculateMastery([80, 80, 80])).toBe("MASTERED");
    expect(calculateMastery([10, 20, 30])).toBe("DEVELOPING");
  });
});

describe("stable activity identity & governance validation (JQ-107, JQ-211, JQ-509, JQ-710, JQ-805)", () => {
  it("builds deterministic cross-version activity keys", () => {
    const a = buildStableActivityKey({
      gradeLevel: 1,
      areaName: "Environmental Activities",
      strandCode: "S1",
      subStrandCode: "SS1",
      outcomeCode: "O1",
      lessonTitle: "Cleaning My Body",
      activityTitle: "Handwashing Check",
    });
    const b = buildStableActivityKey({
      gradeLevel: 1,
      areaName: "  environmental   activities ",
      strandCode: "s1",
      subStrandCode: "ss1",
      outcomeCode: "o1",
      lessonTitle: "Cleaning My Body!",
      activityTitle: "Handwashing Check",
    });
    expect(a).toBe("g1:environmental-activities:s1:ss1:o1:cleaning-my-body:handwashing-check");
    expect(a).toBe(b);
  });

  it("validates paginated admin user search parameters (JQ-107)", () => {
    expect(adminUserListQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(
      adminUserListQuerySchema.parse({ q: "  amani ", role: "LEARNER", status: "ACTIVE", page: "2", pageSize: "10" }),
    ).toEqual({ q: "amani", role: "LEARNER", status: "ACTIVE", page: 2, pageSize: 10 });
    expect(adminUserListQuerySchema.safeParse({ pageSize: 500 }).success).toBe(false);
    expect(adminUserListQuerySchema.safeParse({ role: "SUPERUSER" }).success).toBe(false);
  });

  it("validates opt-in leaderboard nicknames (JQ-509)", () => {
    expect(leaderboardPreferenceSchema.parse({ optedIn: true, alias: " Nyota 1 " })).toEqual({
      optedIn: true,
      alias: "Nyota 1",
    });
    expect(leaderboardPreferenceSchema.safeParse({ optedIn: true, alias: "A" }).success).toBe(false);
    expect(leaderboardPreferenceSchema.safeParse({ optedIn: true, alias: "bad@email.com" }).success).toBe(false);
  });

  it("validates public contact submissions and blocks honeypot spam (JQ-710 / B-02)", () => {
    expect(
      contactMessageSchema.parse({
        name: "Wanjiku Teacher",
        phone: "+254 712 345 678",
        message: "How do I link my classroom?",
        website: "",
      }),
    ).toMatchObject({ name: "Wanjiku Teacher", phone: "+254 712 345 678" });
    expect(
      contactMessageSchema.safeParse({
        name: "Bot",
        phone: "0712345678",
        message: "Spam link here",
        website: "https://spam.example",
      }).success,
    ).toBe(false);
    expect(
      contactMessageSchema.safeParse({
        name: "A",
        phone: "abc",
        message: "Short",
      }).success,
    ).toBe(false);
    expect(contactMessageStatusSchema.parse({ status: "REVIEWED" })).toEqual({ status: "REVIEWED" });
  });

  it("validates guardian consent, erasure review, user status, lesson approval, and pagination schemas", () => {
    expect(
      guardianConsentSchema.parse({
        purposeDecisions: {
          learning_progress: true,
          assessment_results: true,
          teacher_feedback: false,
          ai_tutor: false,
        },
        policyVersion: "1.1",
        consentNote: "Signed form 1A",
      }),
    ).toMatchObject({ purposeDecisions: { learning_progress: true, teacher_feedback: false }, policyVersion: "1.1" });
    expect(guardianConsentSchema.safeParse({ consentGranted: "yes" }).success).toBe(false);
    expect(
      guardianConsentSchema.safeParse({
        purposeDecisions: {
          learning_progress: true,
          assessment_results: true,
          teacher_feedback: true,
          ai_tutor: true,
          analytics: true,
        },
      }).success,
    ).toBe(false);

    expect(erasureReviewSchema.safeParse({ status: "APPROVED" }).success).toBe(true);
    expect(erasureReviewSchema.safeParse({ status: "REJECTED", reason: "No" }).success).toBe(false);
    expect(erasureReviewSchema.safeParse({ status: "REJECTED", reason: "Guardian identity mismatch" }).success).toBe(
      true,
    );

    expect(userStatusUpdateSchema.parse({ status: "DISABLED" })).toEqual({ status: "DISABLED" });
    expect(lessonReviewSchema.parse({ decision: "APPROVED", reviewNote: "Verified for Grade 1" })).toEqual({
      decision: "APPROVED",
      reviewNote: "Verified for Grade 1",
    });
    expect(curriculumCloneSchema.parse({ version: "0.2.0" })).toEqual({ version: "0.2.0" });
    expect(listPaginationQuerySchema.parse({ q: " demo ", page: "2", pageSize: "15" })).toEqual({
      q: "demo",
      page: 2,
      pageSize: 15,
    });
  });
});

describe("AI", () => {
  const broken = {
    name: "a",
    model: "x",
    generateText: async () => {
      throw new Error("down");
    },
  } as unknown as AIProvider;
  const call = (p: AIProvider) => p.generateText({ systemPrompt: "", userPrompt: "" });

  it("falls back when a provider fails", async () => {
    const { provider } = await withFallback(
      new Map<string, AIProvider>([
        ["a", broken],
        ["mock", new MockProvider()],
      ]),
      "a,mock",
      call,
    );
    expect(provider.name).toBe("mock");
  });
  it("fails safely when every provider fails", async () => {
    await expect(withFallback(new Map([["a", broken]]), "a", call)).rejects.toMatchObject({ status: 503 });
  });
  it("redacts obvious personal details and blocks personal questions", () => {
    const out = redact("I am Amani, call 0712 345 678 or a@b.co", ["Amani Demo"]);
    expect(out).not.toMatch(/Amani|0712|a@b/);
    expect(asksForPersonalInfo("What is your phone number?")).toBe(true);
  });

  it("labels configured provider slots with their vendor for usage reporting", () => {
    const registry = buildRegistry({
      AI_PROVIDER_A_NAME: "groq",
      AI_PROVIDER_A_BASE_URL: "https://api.groq.com/openai/v1",
      AI_PROVIDER_A_API_KEY: "test-key",
      AI_PROVIDER_A_MODEL: "openai/gpt-oss-120b",
    });
    expect(registry.get("a")).toMatchObject({ name: "groq", model: "openai/gpt-oss-120b" });
  });

  it("uses the OpenAI-compatible Groq chat endpoint and maps its usage response", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.groq.com/openai/v1/chat/completions");
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer local-test-key");
      expect(JSON.parse(String(init?.body))).toMatchObject({
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: "Be helpful." },
          { role: "user", content: "Reply with OK." },
        ],
      });
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: "OK" } }],
          usage: { prompt_tokens: 4, completion_tokens: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      const provider = new OpenAICompatibleProvider(
        "groq",
        "https://api.groq.com/openai/v1/",
        "local-test-key",
        "openai/gpt-oss-120b",
      );
      await expect(
        provider.generateText({ systemPrompt: "Be helpful.", userPrompt: "Reply with OK." }),
      ).resolves.toMatchObject({
        content: "OK",
        provider: "groq",
        model: "openai/gpt-oss-120b",
        usage: { inputTokens: 4, outputTokens: 1 },
      });
      expect(fetchMock).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
