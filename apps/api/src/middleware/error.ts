import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../shared/errors";
import { logger, serializeError } from "../infrastructure/logging/logger";
import { loggablePath } from "./request-context";

function logFailure(req: Parameters<ErrorRequestHandler>[1], err: unknown) {
  logger.error("request failed", { requestId: req.id, method: req.method, path: loggablePath(req.originalUrl), error: serializeError(err) });
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0]?.message;
    res.status(400).json({
      error: {
        code: "VALIDATION",
        message: firstIssue ? `Please check your input: ${firstIssue}.` : "Please check your details and try again.",
        details: err.issues,
      },
    });
    return;
  }
  if (err instanceof AppError) {
    if (err.status >= 500) logFailure(req, err);
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err?.code === "P2002") {
    res
      .status(409)
      .json({ error: { code: "DUPLICATE", message: "That would create a duplicate record. Check codes and names." } });
    return;
  }
  if (err?.type === "entity.parse.failed" || err?.type === "entity.too.large") {
    res.status(err.status).json({ error: { code: "BAD_BODY", message: "Request body was rejected" } });
    return;
  }
  // Never log request bodies or error messages: they can contain children's data or passwords.
  logFailure(req, err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong" } });
};
