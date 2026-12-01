import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { logger } from "../infrastructure/logging/logger";

declare global {
  namespace Express {
    interface Request {
      /** Correlates the response header, the access log line and any error log line. */
      id: string;
    }
  }
}

const SAFE_ID = /^[A-Za-z0-9_.-]{8,64}$/;

/** Path without the query string, with ids and tokens replaced, so logs never hold learner ids. */
export function loggablePath(url: string) {
  return (url.split("?")[0] ?? "")
    .split("/")
    .map((seg) => (/^\d+$/.test(seg) || (seg.length >= 10 && /\d/.test(seg)) ? ":id" : seg))
    .join("/");
}

/** First middleware: assigns a request ID, returns it as X-Request-Id, logs one line per request. */
export const requestContext: RequestHandler = (req, res, next) => {
  const incoming = req.get("x-request-id");
  req.id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  res.setHeader("x-request-id", req.id);
  const started = process.hrtime.bigint();
  res.on("finish", () => {
    const path = loggablePath(req.originalUrl);
    const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : path === "/api/v1/health" ? "debug" : "info";
    logger[level]("request completed", {
      requestId: req.id,
      method: req.method,
      path,
      status: res.statusCode,
      durationMs: Math.round(Number(process.hrtime.bigint() - started) / 1e5) / 10,
    });
  });
  next();
};
