import { adminUserCreateSchema } from "../../packages/validation/src/index";
import type { Tx } from "../../apps/api/src/infrastructure/database/prisma";
import { ensureReferenceData } from "./reference-data";

/** Demo credentials are never valid for a real administrator. */
const DEMO_PASSWORDS = new Set(["ChangeMe!123", "Jifunze@123"]);
const DEMO_EMAILS = new Set([
  "admin@jifunze.ac.ke",
  "teacher@jifunze.ac.ke",
  "learner@jifunze.ac.ke",
  "parent@jifunze.ac.ke",
  "admin@jifunze.test",
  "teacher@jifunze.test",
  "learner@jifunze.test",
  "parent@jifunze.test",
]);

export type BootstrapInput = { email: string; displayName: string; temporaryPassword: string };
export type BootstrapAccount = { email: string; displayName: string; passwordHash: string };

type Env = Record<string, string | undefined>;
type Parsed = { ok: true; value: BootstrapInput | null } | { ok: false; errors: string[] };

/**
 * Reads the first administrator from BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME and
 * BOOTSTRAP_ADMIN_PASSWORD. All three unset means "no administrator requested" (value: null).
 */
export function readBootstrapInput(env: Env): Parsed {
  const email = env.BOOTSTRAP_ADMIN_EMAIL?.trim();
  const displayName = env.BOOTSTRAP_ADMIN_NAME?.trim();
  const temporaryPassword = env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email && !displayName && !temporaryPassword) return { ok: true, value: null };

  const errors: string[] = [];
  if (!email) errors.push("BOOTSTRAP_ADMIN_EMAIL is required");
  if (!displayName) errors.push("BOOTSTRAP_ADMIN_NAME is required");
  if (!temporaryPassword) errors.push("BOOTSTRAP_ADMIN_PASSWORD is required");
  if (errors.length) return { ok: false, errors };

  const parsed = adminUserCreateSchema.safeParse({ displayName, email, role: "ADMIN", temporaryPassword });
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`) };
  }
  const normalizedEmail = parsed.data.email;
  if (!normalizedEmail) {
    return { ok: false, errors: ["BOOTSTRAP_ADMIN_EMAIL is required"] };
  }
  if (DEMO_EMAILS.has(normalizedEmail)) errors.push("Do not use a demo account email");
  if (DEMO_PASSWORDS.has(parsed.data.temporaryPassword)) errors.push("Do not use a demo password");
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { email: normalizedEmail, displayName: parsed.data.displayName, temporaryPassword: parsed.data.temporaryPassword } };
}

export type BootstrapResult = { status: "created"; userId: string; email: string } | { status: "already-initialised" };

/**
 * Ensures reference data, then creates the first administrator only if no administrator exists.
 * Run it inside one transaction. The password arrives already hashed (hash it before opening the transaction).
 * The account must change its password at first sign-in.
 */
export async function runBootstrap(tx: Tx, account: BootstrapAccount | null): Promise<BootstrapResult> {
  // Two bootstraps at once must not create two administrators.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('jq-bootstrap'))`;
  await ensureReferenceData(tx);

  if ((await tx.userRole.count({ where: { role: { name: "ADMIN" } } })) > 0) return { status: "already-initialised" };
  if (!account) {
    throw new Error("No administrator exists yet. Set BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ADMIN_PASSWORD.");
  }
  if (await tx.user.findUnique({ where: { email: account.email } })) {
    throw new Error("A user with that email already exists and is not an administrator. Choose another email.");
  }

  const user = await tx.user.create({
    data: {
      email: account.email,
      displayName: account.displayName,
      passwordHash: account.passwordHash,
      mustChangePassword: true,
      roles: { create: { role: { connect: { name: "ADMIN" } } } },
    },
  });
  // The new administrator is its own actor: there is no one else to record.
  await tx.auditLog.create({ data: { actorId: user.id, action: "BOOTSTRAP_ADMIN_CREATED", target: user.id } });
  return { status: "created", userId: user.id, email: user.email ?? account.email };
}
