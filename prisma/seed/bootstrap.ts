/**
 * Production bootstrap (JQ-110): reference data and the first administrator, without the demo seed.
 * Safe to run more than once. See docs/deployment/DEPLOYMENT.md, "Bootstrap a real database".
 *
 *   BOOTSTRAP_ADMIN_EMAIL=you@school.example BOOTSTRAP_ADMIN_NAME="Your Name" \
 *   BOOTSTRAP_ADMIN_PASSWORD=<one-time password> npm run db:bootstrap
 */
import { isDatabaseMock, prisma } from "../../apps/api/src/infrastructure/database/prisma";
import { hashPassword } from "../../apps/api/src/modules/auth/auth.service";
import { readBootstrapInput, runBootstrap } from "./bootstrap-core";

async function main() {
  if (isDatabaseMock) {
    throw new Error("Cannot bootstrap without a reachable PostgreSQL database. Set DATABASE_URL and check the database connection.");
  }

  const input = readBootstrapInput(process.env);
  if (!input.ok) {
    console.error("Bootstrap not run:\n- " + input.errors.join("\n- "));
    process.exitCode = 1;
    return;
  }
  const account = input.value
    ? { email: input.value.email, displayName: input.value.displayName, passwordHash: await hashPassword(input.value.temporaryPassword) }
    : null;

  const result = await prisma.$transaction((tx) => runBootstrap(tx, account), { timeout: 30_000 });
  if (result.status === "created") {
    console.log(`Reference data is in place. Created administrator ${result.email}.`);
    console.log("They must change the one-time password at first sign-in. The password was not printed or stored in plain text.");
  } else {
    console.log("Reference data is in place. An administrator already exists, so no account was created.");
  }
}

main()
  .catch((error: unknown) => {
    console.error(`Bootstrap failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
