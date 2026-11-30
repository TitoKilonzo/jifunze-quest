import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../shared/errors";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: { code: "VALIDATION", message: "Invalid request", details: err.issues } });
    return;
  }
  if (err instanceof AppError) {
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
  // Never log request bodies: they can contain children's data or passwords.
  console.error(`[error] ${req.method} ${req.path}`, err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong" } });
};
