import { z } from "zod";

export const loginSchema = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) });
export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(200).transform((email) => email.toLowerCase()),
    password: z.string().min(12).max(200),
    adultConfirmation: z.literal(true),
  })
  .strict();
export type RegistrationInput = z.infer<typeof registerSchema>;

const id = z.string().min(1).max(64);
export const submitAttemptSchema = z.object({
  responses: z
    .array(
      z.object({
        questionId: id,
        answer: z.union([z.object({ choice: id }).strict(), z.object({ pairs: z.record(id, id) }).strict()]),
      }),
    )
    .min(1)
    .max(100),
});
export type SubmittedResponse = z.infer<typeof submitAttemptSchema>["responses"][number];

export const tutorSchema = z.object({ question: z.string().trim().min(2).max(300) });
export const generateSchema = z.object({ outcomeId: id });
export const reviewSchema = z.object({ decision: z.enum(["APPROVED", "REJECTED"]) });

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

const question = z
  .discriminatedUnion("type", [
    choiceQuestion.extend({ type: z.literal("MULTIPLE_CHOICE") }),
    choiceQuestion.extend({ type: z.literal("TRUE_FALSE") }),
    matchingQuestion,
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
    } else {
      if (!q.options.some((o) => o.key === q.answer.correct)) fail("answer.correct must be one of the option keys");
      if (q.type === "TRUE_FALSE" && q.options.length !== 2) fail("TRUE_FALSE needs exactly two options");
    }
  });

const activity = z.object({
  title: text,
  type: z.enum(["MATCHING", "MULTIPLE_CHOICE", "TRUE_FALSE", "MIXED"]),
  passMark: z.number().int().min(1).max(100).default(70),
  maxAttempts: z.number().int().min(1).max(20).default(3),
  xpReward: z.number().int().min(0).max(1000).default(10),
  questions: z.array(question).min(1),
});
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
