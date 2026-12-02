import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@jq/validation";
import { requireAuth, SESSION_COOKIE } from "../../middleware/auth";
import { env } from "../../config/env";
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
  keyGenerator: (req) => `${req.ip}|${String(req.body?.identifier ?? req.body?.email ?? "").trim().toLowerCase()}`,
  message: { error: { code: "RATE_LIMITED", message: "Too many attempts. Try again later." } },
});

const registrationLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 5,
  message: { error: { code: "RATE_LIMITED", message: "Too many registration attempts. Try again later." } },
});

const passwordResetRequestLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 5,
  message: { error: { code: "RATE_LIMITED", message: "Too many reset requests. Try again later." } },
});
const passwordResetAttemptLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  message: { error: { code: "RATE_LIMITED", message: "Too many reset attempts. Try again later." } },
});

authRoutes.post("/sign-in", loginLimit, async (req, res) => {
  const body = loginSchema.parse(req.body);
  const { token, expiresAt, csrfToken, user } = await auth.login(body.identifier ?? body.email!, body.password);
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, expires: expiresAt });
  res.json({ user, csrfToken });
});

authRoutes.get("/me", requireAuth, (req, res) => {
  const { userId, displayName, roles, csrfToken, mustChangePassword } = req.auth!;
  res.json({ user: { id: userId, displayName, roles, mustChangePassword }, csrfToken });
});

authRoutes.post("/change-password", requireAuth, async (req, res) => {
  const body = changePasswordSchema.parse(req.body);
  const authSession = req.auth!;
  await auth.changePassword(authSession.userId, authSession.sessionId, body.currentPassword, body.newPassword);
  res.json({
    user: {
      id: authSession.userId,
      displayName: authSession.displayName,
      roles: authSession.roles,
      mustChangePassword: false,
    },
    csrfToken: authSession.csrfToken,
  });
});

authRoutes.post("/sign-out", requireAuth, async (req, res) => {
  await auth.logout(req.auth!.sessionId);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.status(204).end();
});

authRoutes.post("/register", registrationLimit, async (req, res) => {
  const body = registerSchema.parse(req.body);
  await auth.registerAdultAccount(body);
  res.status(201).json({ message: "Account created. Sign in to continue." });
});
authRoutes.post("/forgot-password", passwordResetRequestLimit, async (req, res) => {
  const body = forgotPasswordSchema.parse(req.body);
  await auth.requestPasswordReset(body.email);
  res.status(202).json({ message: "If an account exists for that email, reset instructions will be sent." });
});
authRoutes.post("/reset-password", passwordResetAttemptLimit, async (req, res) => {
  const body = resetPasswordSchema.parse(req.body);
  await auth.resetPassword(body.token, body.newPassword);
  res.json({ message: "Password reset. Sign in with your new password." });
});
