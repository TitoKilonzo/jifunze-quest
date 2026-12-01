/** JQ-111: request IDs and logs that carry no passwords, tokens or children's text. */
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { logger, redact, serializeError } from "../src/infrastructure/logging/logger";
import { loggablePath } from "../src/middleware/request-context";
import { AppError } from "../src/shared/errors";

function captureStdout() {
  const lines: string[] = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  return lines;
}

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.LOG_LEVEL;
});

describe("logger", () => {
  it("redacts sensitive keys, nested and in arrays, and cuts long strings", () => {
    const out = redact({
      password: "ChangeMe!123",
      user: { email: "a@b.test", displayName: "Amani Demo", role: "LEARNER" },
      list: [{ token: "abc" }],
      note: "x".repeat(500),
    }) as Record<string, any>;
    expect(out.password).toBe("[redacted]");
    expect(out.user.email).toBe("[redacted]");
    expect(out.user.displayName).toBe("[redacted]");
    expect(out.user.role).toBe("LEARNER");
    expect(out.list[0].token).toBe("[redacted]");
    expect(out.note.length).toBeLessThan(310);
  });

  it("keeps the error type and frames but drops messages that may quote data", () => {
    const prismaLike = Object.assign(new Error("Invalid create() data: { answer: 'Amani likes cats' }"), {
      name: "PrismaClientKnownRequestError",
      code: "P2002",
    });
    const text = JSON.stringify(serializeError(prismaLike));
    expect(text).toContain("PrismaClientKnownRequestError");
    expect(text).toContain("P2002");
    expect(text).not.toContain("Amani");
    expect(JSON.stringify(serializeError(new AppError(503, "AI_UNAVAILABLE", "Try again later")))).toContain("Try again later");
  });

  it("writes one JSON line per entry and respects LOG_LEVEL", () => {
    const lines = captureStdout();
    process.env.LOG_LEVEL = "warn";
    logger.info("hidden");
    logger.error("shown", { password: "secret", status: 500 });
    expect(lines).toHaveLength(1);
    const entry = JSON.parse(lines[0]!);
    expect(entry).toMatchObject({ level: "error", msg: "shown", status: 500, password: "[redacted]" });
    expect(typeof entry.time).toBe("string");
  });
});

describe("request IDs", () => {
  const app = createApp();

  it("sets X-Request-Id and echoes a safe incoming one", async () => {
    const generated = await request(app).get("/api/v1/nope");
    expect(generated.status).toBe(404);
    expect(generated.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    const echoed = await request(app).get("/api/v1/nope").set("x-request-id", "client-req-12345");
    expect(echoed.headers["x-request-id"]).toBe("client-req-12345");
  });

  it("replaces an unsafe incoming ID", async () => {
    const res = await request(app).get("/api/v1/nope").set("x-request-id", "has spaces & symbols!");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("logs the request with its ID but never the query string or raw ids", async () => {
    const lines = captureStdout();
    process.env.LOG_LEVEL = "info";
    const res = await request(app).get("/api/v1/nope/cm1abcdefghij12345?token=secret123&name=Amani");
    const logged = lines.join("");
    expect(logged).toContain(res.headers["x-request-id"]);
    expect(logged).toContain('"status":404');
    expect(logged).not.toContain("secret123");
    expect(logged).not.toContain("Amani");
    expect(logged).not.toContain("cm1abcdefghij12345");
  });

  it("replaces id-like path segments", () => {
    expect(loggablePath("/api/v1/teacher/learners/cm1abcdefghij12345/report?x=1")).toBe(
      "/api/v1/teacher/learners/:id/report",
    );
    expect(loggablePath("/api/v1/learner/progress")).toBe("/api/v1/learner/progress");
  });
});
