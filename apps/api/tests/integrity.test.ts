import { afterAll, expect, it } from "vitest";
import { prisma } from "../src/infrastructure/database/prisma";

afterAll(() => prisma.$disconnect());

// Prisma cannot describe this index, so a later auto-generated migration could drop it.
it("keeps the one-open-attempt database index", async () => {
  const rows = await prisma.$queryRaw<
    unknown[]
  >`SELECT 1 AS ok FROM pg_indexes WHERE indexname = 'assessment_attempts_one_open'`;
  expect(rows).toHaveLength(1);
});
