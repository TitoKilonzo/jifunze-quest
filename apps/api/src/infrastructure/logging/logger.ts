import { AppError } from "../../shared/errors";

/**
 * Structured JSON logger (JQ-111). One JSON object per line on stdout, so the host's log stream
 * (Render) is the single place to look. Filter with `"level":"error"`.
 *
 * Privacy (ADR-010): fields are redacted by key, long strings are cut, and error *messages* are not
 * logged unless the application wrote them, because Prisma, SMTP and AI-provider messages can quote
 * the data involved (children's text, emails). Never pass request bodies or learner answers.
 *
 * Reads process.env directly, not config/env, so unit tests need no database settings.
 */
type Level = "debug" | "info" | "warn" | "error";
const RANK: Record<Level | "silent", number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 99 };

function threshold() {
  const configured = process.env.LOG_LEVEL as Level | "silent" | undefined;
  if (configured && configured in RANK) return RANK[configured];
  return process.env.NODE_ENV === "test" ? RANK.silent : RANK.info;
}

const SENSITIVE_KEY =
  /pass(word|wd)|token|secret|cookie|authorization|csrf|api[-_]?key|answer|question|response|body|email|phone|display[-_]?name|content|text|prompt|transcript/i;
const MAX_STRING = 300;
const MAX_DEPTH = 4;

export function redact(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return "[truncated]";
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : redact(v, depth + 1);
  }
  return out;
}

/** Error name, code and stack frames only. The message is kept just for our own AppError. */
export function serializeError(err: unknown) {
  if (!(err instanceof Error)) return { type: typeof err };
  const out: Record<string, unknown> = { type: err.name };
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string" || typeof code === "number") out.code = code;
  if (err instanceof AppError) out.message = err.message;
  // The first stack line repeats the message, so keep only the "at ..." frames.
  out.stack = (err.stack ?? "")
    .split("\n")
    .filter((line) => line.trim().startsWith("at "))
    .slice(0, 8)
    .map((line) => line.trim());
  return out;
}

function write(level: Level, msg: string, fields?: Record<string, unknown>) {
  if (RANK[level] < threshold()) return;
  const line = { time: new Date().toISOString(), level, msg, ...(redact(fields ?? {}) as object) };
  process.stdout.write(`${JSON.stringify(line)}\n`);
}

export const logger = {
  debug: (msg: string, fields?: Record<string, unknown>) => write("debug", msg, fields),
  info: (msg: string, fields?: Record<string, unknown>) => write("info", msg, fields),
  warn: (msg: string, fields?: Record<string, unknown>) => write("warn", msg, fields),
  error: (msg: string, fields?: Record<string, unknown>) => write("error", msg, fields),
};
