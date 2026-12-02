import { moderateOutput } from "./safety";

/** JQ-607: prompt for lesson summaries. Bump the version if the wording changes. */
export const SUMMARY_PROMPT = {
  name: "lesson-summary",
  version: 1,
  template:
    "Summarise the lesson below for a primary-school teacher to review. Use 3 to 5 short, simple sentences. Only use facts that are in the lesson. Do not add new facts, names, links or questions. Write the summary only, with no heading.",
} as const;

const MIN_LENGTH = 20;
const MAX_LENGTH = 1200;

export type SummaryCheck = { ok: true; text: string } | { ok: false; reason: "EMPTY" | "TOO_LONG" | "UNSAFE" };

/** Check a model's summary before it is saved as a draft. A rejected summary is never stored. */
export function checkSummary(raw: string): SummaryCheck {
  const text = raw.trim();
  if (text.length < MIN_LENGTH) return { ok: false, reason: "EMPTY" };
  if (text.length > MAX_LENGTH) return { ok: false, reason: "TOO_LONG" };
  if (!moderateOutput(text).allowed) return { ok: false, reason: "UNSAFE" };
  return { ok: true, text };
}

/** Only the lesson's own title and text are sent: no learner, class or school data. */
export function summaryUserPrompt(lesson: { title: string; content: string }): string {
  return `Lesson: ${lesson.title}\n${lesson.content}`;
}
