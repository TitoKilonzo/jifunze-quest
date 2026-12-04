/**
 * JQ-110 production bootstrap. Needs a migrated, seeded development database.
 * Database checks run inside transactions that are always rolled back, so they leave no data behind.
 */
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/infrastructure/database/prisma";
import { hashPassword } from "../src/modules/auth/auth.service";
import { readBootstrapInput, runBootstrap, type BootstrapResult } from "../../../prisma/seed/bootstrap-core";
import { ensureReferenceData } from "../../../prisma/seed/reference-data";

afterAll(() => prisma.$disconnect());

class Rollback extends Error {}
const validEnv = {
  BOOTSTRAP_ADMIN_EMAIL: "First.Admin@school.example",
  BOOTSTRAP_ADMIN_NAME: "First Admin",
  BOOTSTRAP_ADMIN_PASSWORD: "a-long-one-time-password",
};

describe("bootstrap input", () => {
  it("treats no variables as no administrator requested", () => {
    expect(readBootstrapInput({})).toEqual({ ok: true, value: null });
  });
  it("lowercases a valid email and accepts a strong password", () => {
    const result = readBootstrapInput(validEnv);
    expect(result).toMatchObject({ ok: true, value: { email: "first.admin@school.example", displayName: "First Admin" } });
  });
  it("names every missing variable when only some are set", () => {
    const result = readBootstrapInput({ BOOTSTRAP_ADMIN_EMAIL: "a@school.example" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toHaveLength(2);
  });
  it("rejects a short password, the demo password and demo addresses", () => {
    expect(readBootstrapInput({ ...validEnv, BOOTSTRAP_ADMIN_PASSWORD: "short" }).ok).toBe(false);
    expect(readBootstrapInput({ ...validEnv, BOOTSTRAP_ADMIN_PASSWORD: "ChangeMe!123" }).ok).toBe(false);
    expect(readBootstrapInput({ ...validEnv, BOOTSTRAP_ADMIN_PASSWORD: "Jifunze@123" }).ok).toBe(false);
    expect(readBootstrapInput({ ...validEnv, BOOTSTRAP_ADMIN_EMAIL: "admin@jifunze.test" }).ok).toBe(false);
    expect(readBootstrapInput({ ...validEnv, BOOTSTRAP_ADMIN_EMAIL: "admin@jifunze.ac.ke" }).ok).toBe(false);
  });
});

describe("reference data", () => {
  it("is idempotent and leaves roles, levels and badges in place", async () => {
    const count = () => Promise.all([prisma.role.count(), prisma.level.count(), prisma.badge.count()]);
    await ensureReferenceData(prisma);
    const before = await count();
    await ensureReferenceData(prisma);
    expect(await count()).toEqual(before);
    expect(before[0]).toBe(4);
    expect(await prisma.level.findFirst({ where: { xpThreshold: 0 } })).not.toBeNull();
    expect(await prisma.badge.findUnique({ where: { code: "FIRST_QUEST" } })).not.toBeNull();
  });
});

describe("bootstrap run", () => {
  const account = async () => ({
    email: "first.admin@school.example",
    displayName: "First Admin",
    passwordHash: await hashPassword("a-long-one-time-password"),
  });

  it("creates nothing when an administrator already exists", async () => {
    const acct = await account();
    let result: BootstrapResult | undefined;
    let created: unknown;
    await expect(
      prisma.$transaction(async (tx) => {
        result = await runBootstrap(tx, acct);
        created = await tx.user.findUnique({ where: { email: acct.email } });
        throw new Rollback();
      }),
    ).rejects.toBeInstanceOf(Rollback);
    expect(result).toEqual({ status: "already-initialised" });
    expect(created).toBeNull();
  });

  it("creates one audited administrator who must change the password, then refuses a second run", async () => {
    const acct = await account();
    let first: BootstrapResult | undefined;
    let second: BootstrapResult | undefined;
    let user: any;
    let audit: unknown;
    await expect(
      prisma.$transaction(
        async (tx) => {
          // Simulate a fresh database: no administrator yet.
          await tx.userRole.deleteMany({ where: { role: { name: "ADMIN" } } });
          first = await runBootstrap(tx, acct);
          user = await tx.user.findUnique({ where: { email: acct.email }, include: { roles: { include: { role: true } } } });
          audit = await tx.auditLog.findFirst({ where: { action: "BOOTSTRAP_ADMIN_CREATED", target: user?.id } });
          second = await runBootstrap(tx, { ...acct, email: "second.admin@school.example" });
          throw new Rollback();
        },
        { timeout: 20_000 },
      ),
    ).rejects.toBeInstanceOf(Rollback);
    expect(first?.status).toBe("created");
    expect(user.mustChangePassword).toBe(true);
    expect(user.roles.map((r: any) => r.role.name)).toEqual(["ADMIN"]);
    expect(user.passwordHash).not.toContain("a-long-one-time-password");
    expect(audit).not.toBeNull();
    expect(second).toEqual({ status: "already-initialised" });
  });

  it("refuses to run with no administrator and no account details", async () => {
    await expect(
      prisma.$transaction(
        async (tx) => {
          await tx.userRole.deleteMany({ where: { role: { name: "ADMIN" } } });
          await runBootstrap(tx, null);
        },
        { timeout: 20_000 },
      ),
    ).rejects.toThrow(/No administrator exists/);
  });
});
