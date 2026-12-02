import { createHash, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import type { Role } from "@jq/shared-types";
import { findSession } from "../modules/auth/auth.service";
import { AppError, forbidden } from "../shared/errors";
import { webOrigins } from "../config/env";

export const SESSION_COOKIE = "jq_session";
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        displayName: string;
        roles: Role[];
        csrfToken: string;
        sessionId: string;
        mustChangePassword: boolean;
      };
    }
  }
}

/** Reject browser requests that come from an origin we do not serve. */
export const checkOrigin: RequestHandler = (req, _res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (!origin) return next();
  const host = req.get("host");
  let sameHost = false;
  try {
    sameHost = Boolean(host && new URL(origin).host === host);
  } catch {
    sameHost = false;
  }
  if (!sameHost && !webOrigins.includes(origin)) {
    throw new AppError(403, "BAD_ORIGIN", "Request origin is not allowed");
  }
  next();
};

/** Session required. Mutating requests must also carry the CSRF token. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = req.cookies?.[SESSION_COOKIE];
  const session = typeof token === "string" ? await findSession(hashToken(token)) : null;
  if (!session) throw new AppError(401, "UNAUTHENTICATED", "Please sign in");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const sent = Buffer.from(req.get("x-csrf-token") ?? "");
    const expected = Buffer.from(session.csrfToken);
    if (sent.length !== expected.length || !timingSafeEqual(sent, expected)) {
      throw new AppError(403, "CSRF", "Invalid CSRF token");
    }
  }
  req.auth = session;
  next();
};

export const requirePasswordChanged: RequestHandler = (req, _res, next) => {
  if (req.auth?.mustChangePassword) {
    throw new AppError(403, "PASSWORD_CHANGE_REQUIRED", "Change your temporary password before continuing");
  }
  next();
};

export const requireRole =
  (...allowed: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (req.auth?.mustChangePassword) {
      throw new AppError(403, "PASSWORD_CHANGE_REQUIRED", "Change your temporary password before continuing");
    }
    if (!req.auth?.roles.some((r) => allowed.includes(r))) throw forbidden();
    next();
  };
