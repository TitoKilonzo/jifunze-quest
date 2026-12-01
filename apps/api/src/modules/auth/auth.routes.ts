import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { loginSchema, registerSchema } from "@jq/validation";
import { requireAuth, SESSION_COOKIE } from "../../middleware/auth";
import { env } from "../../config/env";
import { todo } from "../../shared/todo";
import * as auth from "./auth.service";

export const authRoutes = Router();

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

// Keyed by IP + email: a whole school can share one IP address.
const loginLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: env.LOGIN_RATE_LIMIT,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${req.ip}|${String(req.body?.email ?? "").toLowerCase()}`,
  message: { error: { code: "RATE_LIMITED", message: "Too many attempts. Try again later." } },
});

const registrationLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 5,
  message: { error: { code: "RATE_LIMITED", message: "Too many registration attempts. Try again later." } },
});

authRoutes.post("/sign-in", loginLimit, async (req, res) => {
  const body = loginSchema.parse(req.body);
  const { token, expiresAt, csrfToken, user } = await auth.login(body.email, body.password);
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, expires: expiresAt });
  res.json({ user, csrfToken });
});

authRoutes.get("/me", requireAuth, (req, res) => {
  const { userId, displayName, roles, csrfToken } = req.auth!;
  res.json({ user: { id: userId, displayName, roles }, csrfToken });
});

authRoutes.post("/sign-out", requireAuth, async (req, res) => {
  await auth.logout(req.auth!.sessionId);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
});

authRoutes.post("/register", registrationLimit, async (req, res) => {
  const body = registerSchema.parse(req.body);
  const { token, expiresAt, csrfToken, user } = await auth.registerAdultAccount(body);
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, expires: expiresAt });
  res.status(201).json({ user, csrfToken });
});
authRoutes.post("/forgot-password", todo("JQ-106", "Backend", "Password reset by single-use, expiring token"));
