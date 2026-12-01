import { randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2"; // Argon2id is the library default
import type { Role } from "@jq/shared-types";
import { prisma } from "../../infrastructure/database/prisma";
import { hashToken } from "../../middleware/auth";
import { AppError } from "../../shared/errors";
import { env } from "../../config/env";
import type { RegistrationInput } from "@jq/validation";

export const hashPassword = (p: string) => hash(p);
// Verified against when the email is unknown, so both cases take similar time.
const dummyHash = hash("not-a-real-password");

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: { roles: { include: { role: true } } },
  });
  const ok = await verify(user?.passwordHash ?? (await dummyHash), password);
  if (!user || !ok || user.status !== "ACTIVE") {
    throw new AppError(401, "BAD_CREDENTIALS", "Email or password is incorrect");
  }
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + env.SESSION_HOURS * 3_600_000);
  await prisma.session.create({ data: { userId: user.id, tokenHash: hashToken(token), csrfToken, expiresAt } });
  return {
    token,
    expiresAt,
    csrfToken,
    user: { id: user.id, displayName: user.displayName, roles: user.roles.map((r) => r.role.name as Role) },
  };
}

export async function registerAdultAccount(input: RegistrationInput) {
  const passwordHash = await hashPassword(input.password);
  const token = randomBytes(32).toString("base64url");
  const csrfToken = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + env.SESSION_HOURS * 3_600_000);
  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        email: input.email,
        displayName: input.displayName,
        passwordHash,
        roles: { create: { role: { connect: { name: "PARENT" } } } },
      },
      include: { roles: { include: { role: true } } },
    });
    await tx.session.create({ data: { userId: createdUser.id, tokenHash: hashToken(token), csrfToken, expiresAt } });
    return createdUser;
  });
  return {
    token,
    expiresAt,
    csrfToken,
    user: { id: user.id, displayName: user.displayName, roles: user.roles.map((r) => r.role.name as Role) },
  };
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
  };
}

export const logout = (sessionId: string) => prisma.session.deleteMany({ where: { id: sessionId } });
