import { randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2"; // Argon2id is the library default
import type { Role } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { hashToken } from "../../middleware/auth";
import { AppError } from "../../shared/errors";
import { logger, serializeError } from "../../infrastructure/logging/logger";
import { env } from "../../config/env";
import type { RegistrationInput } from "@jq/validation";
import { isSmtpConfigured, sendPasswordResetEmail } from "../../infrastructure/email/smtp";

export const hashPassword = (p: string) => hash(p);
// Verified against when the email is unknown, so both cases take similar time.
const dummyHash = hash("not-a-real-password");

export async function login(identifier: string, password: string) {
  const normalized = identifier.trim();
  const where = normalized.includes("@")
    ? { email: normalized.toLowerCase() }
    : { schoolIssuedId: normalized.toUpperCase() };
  const user = await prisma.user.findUnique({
    where,
    include: { roles: { include: { role: true } } },
  });
  const ok = await verify(user?.passwordHash ?? (await dummyHash), password);
  if (!user || !ok || user.status !== "ACTIVE") {
    throw new AppError(
      401,
      "BAD_CREDENTIALS",
      "We couldn't sign you in. Check your email or school ID and password, then try again.",
    );
  }
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + env.SESSION_HOURS * 3_600_000);
  await prisma.session.create({ data: { userId: user.id, tokenHash: hashToken(token), csrfToken, expiresAt } });
  return {
    token,
    expiresAt,
    csrfToken,
    user: {
      id: user.id,
      displayName: user.displayName,
      roles: user.roles.map((r) => r.role.name as Role),
      mustChangePassword: user.mustChangePassword,
    },
  };
}

export async function registerAdultAccount(input: RegistrationInput) {
  const passwordHash = await hashPassword(input.password);
  try {
    await prisma.user.create({
      data: {
        email: input.email,
        displayName: input.displayName,
        passwordHash,
        roles: { create: { role: { connect: { name: "PARENT" } } } },
      },
    });
  } catch (error) {
    // Email is the only unique value set here. Prisma 7 driver adapters do not always fill meta.target,
    // so match on the code and reply the same way whether or not the account already existed.
    if (!(typeof error === "object" && error !== null && "code" in error && error.code === "P2002")) throw error;
  }
}

export function isDuplicateEmail(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "P2002") return false;
  if (!("meta" in error) || typeof error.meta !== "object" || error.meta === null || !("target" in error.meta)) {
    return false;
  }
  const target = error.meta.target;
  return Array.isArray(target)
    ? target.includes("email")
    : typeof target === "string" && target.toLowerCase().includes("email");
}

export async function changePassword(userId: string, sessionId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, status: true },
  });
  if (!user || user.status !== "ACTIVE" || !(await verify(user.passwordHash, currentPassword))) {
    throw new AppError(401, "BAD_CREDENTIALS", "Current password is incorrect");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false } }),
    prisma.session.deleteMany({ where: { userId, id: { not: sessionId } } }),
  ]);
}

export async function requestPasswordReset(email: string) {
  if (!isSmtpConfigured()) {
    throw new AppError(503, "EMAIL_UNAVAILABLE", "Password reset is temporarily unavailable");
  }

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email: true, status: true },
  });
  if (!user || user.status !== "ACTIVE" || !user.email) return;

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 30 * 60_000);
  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await tx.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });
  });

  // Keep SMTP latency out of the response so it cannot signal whether the account exists.
  const recipient = user.email;
  void sendPasswordResetEmail(recipient, token).catch((error: unknown) => {
    logger.error("Password-reset email delivery failed", { error: serializeError(error) });
  });
}

export async function resetPassword(token: string, newPassword: string) {
  const now = new Date();
  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true, user: { select: { status: true } } },
  });
  if (!resetToken || resetToken.usedAt || resetToken.expiresAt <= now || resetToken.user.status !== "ACTIVE") {
    throw new AppError(400, "INVALID_RESET_TOKEN", "This password reset link is invalid or expired");
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: resetToken.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (consumed.count !== 1) {
      throw new AppError(400, "INVALID_RESET_TOKEN", "This password reset link is invalid or expired");
    }

    const user = await tx.user.findFirst({
      where: { id: resetToken.userId, status: "ACTIVE" },
      select: { id: true },
    });
    if (!user) throw new AppError(400, "INVALID_RESET_TOKEN", "This password reset link is invalid or expired");

    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false },
    });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await tx.passwordResetToken.deleteMany({ where: { userId: user.id, id: { not: resetToken.id } } });
  });
}

export async function findSession(tokenHash: string) {
  const s = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: { include: { roles: { include: { role: true } } } } },
  });
  if (!s || s.expiresAt < new Date() || s.user.status !== "ACTIVE") return null;
  return {
    sessionId: s.id,
    csrfToken: s.csrfToken,
    userId: s.userId,
    displayName: s.user.displayName,
    roles: s.user.roles.map((r) => r.role.name as Role),
    mustChangePassword: s.user.mustChangePassword,
  };
}

export const logout = (sessionId: string) => prisma.session.deleteMany({ where: { id: sessionId } });
