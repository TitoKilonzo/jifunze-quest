import { moderateOutput, redact } from "./safety";

/** JQ-608: wording for the teacher assistant. Bump the version if the wording changes. */
export const TEACHER_PROMPT = {
  name: "teacher-assistant",
  version: 1,
  template:
    "You help a primary-school teacher in Kenya plan lessons and classroom activities for the CBC curriculum. Give practical answers in short, simple steps. Use only the lesson text and the request you are given. Never ask for, guess or repeat names, contact details or other personal information about children. If the request is about one particular child, say you cannot discuss individual children and give general ideas instead. Do not give medical, legal or discipline advice about individual children.",
} as const;

const MAX_REPLY = 3000;
const MIN_REQUEST_LETTERS = 3;

/**
 * Remove learner data from what the teacher typed BEFORE it can reach a provider: emails, phone
 * numbers, and every name of a learner in the teacher's classrooms (and the teacher's own name).
 * Rule-based, so a name that is not in the class lists cannot be found: the screen tells teachers
 * not to type names. Returns null when nothing useful is left after the removal.
 */
export function prepareTeacherRequest(text: string, knownNames: string[]): string | null {
  const cleaned = redact(text.trim(), knownNames);
  const letters = cleaned.replace(/\[removed\]/g, "").replace(/[^\p{L}]/gu, "");
  return letters.length >= MIN_REQUEST_LETTERS ? cleaned : null;
}

/** Only the request and, if the teacher chose one, the lesson's own text. No ids, no class data. */
export function teacherUserPrompt(request: string, lesson?: { title: string; content: string }): string {
  return lesson ? `Lesson: ${lesson.title}\n${lesson.content}\n\nRequest: ${request}` : `Request: ${request}`;
}

export type ReplyCheck = { ok: true; text: string } | { ok: false; reason: "EMPTY" | "TOO_LONG" | "UNSAFE" };

/** Check the provider's answer before the teacher sees it. */
export function checkTeacherReply(raw: string): ReplyCheck {
  const text = raw.trim();
  if (!text) return { ok: false, reason: "EMPTY" };
  if (text.length > MAX_REPLY) return { ok: false, reason: "TOO_LONG" };
  if (!moderateOutput(text).allowed) return { ok: false, reason: "UNSAFE" };
  return { ok: true, text };
}
