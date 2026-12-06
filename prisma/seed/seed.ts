import { readFileSync } from "node:fs";
import { CONSENT_PURPOSES, curriculumImportSchema } from "../../packages/validation/src/index";
import { databaseConnectionError, isDatabaseMock, prisma } from "../../apps/api/src/infrastructure/database/prisma";
import { hashPassword } from "../../apps/api/src/modules/auth/auth.service";
import { importCurriculum, publishVersion } from "../../apps/api/src/modules/curriculum/curriculum.service";
import { ensureReferenceData } from "./reference-data";

if (process.env.NODE_ENV === "production") throw new Error("The demo seed must never run in production.");
const password = process.env.SEED_PASSWORD || "Jifunze@123";

if (isDatabaseMock) {
  const reason = !process.env.DATABASE_URL?.trim()
    ? "DATABASE_URL is not set."
    : databaseConnectionError
      ? `PostgreSQL reported: ${databaseConnectionError}`
      : "The configured PostgreSQL connection could not be established.";
  throw new Error(
    `Cannot seed without a reachable PostgreSQL database. ${reason} Verify the credentials in .env and ensure they match the running PostgreSQL server.`,
  );
}

async function user(
  email: string,
  displayName: string,
  role: "LEARNER" | "TEACHER" | "PARENT" | "ADMIN",
  schoolIssuedId?: string,
) {
  const r = await prisma.role.upsert({ where: { name: role }, create: { name: role }, update: {} });
  const passwordHash = await hashPassword(password);
  const legacyEmail = email.replace("@jifunze.ac.ke", "@jifunze.test");
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    const legacyUser = await prisma.user.findUnique({ where: { email: legacyEmail } });
    if (legacyUser) {
      return prisma.user.update({
        where: { id: legacyUser.id },
        data: { email, passwordHash, ...(schoolIssuedId ? { schoolIssuedId } : {}) },
      });
    }
  }
  return prisma.user.upsert({
    where: { email },
    update: { passwordHash, ...(schoolIssuedId ? { schoolIssuedId } : {}) },
    create: {
      email,
      schoolIssuedId,
      displayName,
      passwordHash,
      roles: { create: { roleId: r.id } },
    },
  });
}

async function main() {
  await ensureReferenceData(prisma);
  const admin = await user("admin@jifunze.ac.ke", "Demo Admin", "ADMIN");
  const teacher = await user("teacher@jifunze.ac.ke", "Demo Teacher", "TEACHER");
  const learner = await user("learner@jifunze.ac.ke", "Amani Demo", "LEARNER", "JQ-G1-001");
  const parent = await user("parent@jifunze.ac.ke", "Demo Parent", "PARENT");

  const school = await prisma.school.upsert({ where: { code: "DEMO" }, create: { code: "DEMO", name: "Demo Primary School" }, update: {} });
  const classroom = await prisma.classroom.upsert({
    where: { schoolId_name: { schoolId: school.id, name: "Grade 1 Blue" } },
    create: { schoolId: school.id, name: "Grade 1 Blue", gradeLevel: 1 }, update: {},
  });
  for (const [u, memberType] of [[teacher, "TEACHER"], [learner, "LEARNER"]] as const) {
    await prisma.schoolMembership.createMany({ data: [{ userId: u.id, schoolId: school.id, membershipType: memberType }], skipDuplicates: true });
    await prisma.classroomMember.createMany({ data: [{ userId: u.id, classroomId: classroom.id, memberType }], skipDuplicates: true });
  }
  await prisma.guardianRelationship.createMany({
    data: [
      {
        guardianId: parent.id,
        learnerId: learner.id,
        relationship: "Parent",
        consentGranted: true,
        consentRecordedAt: new Date(),
        consentNote: "Demo seed consent",
      },
    ],
    skipDuplicates: true,
  });

  // Access is decided per purpose from consent records, so the demo family needs them.
  // Only when there are none: re-seeding never overrides a choice the demo parent made.
  const consentKey = { guardianId: parent.id, learnerId: learner.id };
  if ((await prisma.consentRecord.count({ where: consentKey })) === 0) {
    await prisma.consentRecord.createMany({
      data: CONSENT_PURPOSES.map((purpose) => ({
        ...consentKey,
        purpose,
        policyVersion: "1.1",
        granted: purpose !== "ai_tutor",
        note: "Demo seed consent",
      })),
    });
  }

  // Quest rules are data (see apps/api/src/modules/gamification/quests.ts). Create once, never overwrite.
  if ((await prisma.quest.count()) === 0) {
    await prisma.quest.createMany({
      data: [
        { title: "First steps", description: "Pass your first activity.", criteria: { type: "passed_activities", count: 1, rewardXp: 5 } },
        { title: "Keen learner", description: "Pass 3 different activities.", criteria: { type: "passed_activities", count: 3, rewardXp: 15 } },
        { title: "Lesson explorer", description: "Finish 2 lessons.", criteria: { type: "completed_lessons", count: 2, rewardXp: 10 } },
        { title: "Rising star", description: "Earn 50 XP.", criteria: { type: "xp_earned", points: 50, rewardXp: 20 } },
      ],
    });
  }
  // Import + publish only on an empty database, so re-seeding never replaces live content.
  if ((await prisma.curriculumVersion.count()) === 0) {
    const data = curriculumImportSchema.parse(JSON.parse(readFileSync(new URL("./content/grade1-demo.json", import.meta.url), "utf8")));
    const version = await importCurriculum(data, admin.id);
    const lessons = await prisma.lesson.findMany({
      where: { outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: version.id } } } } } },
      select: { id: true },
    });
    await prisma.lessonReview.createMany({
      data: lessons.map(({ id }) => ({
        lessonId: id,
        reviewerId: admin.id,
        decision: "APPROVED",
        notes: "Pre-approved demo curriculum",
      })),
    });
    await prisma.lesson.updateMany({
      where: { id: { in: lessons.map(({ id }) => id) } },
      data: { reviewNote: "Approved: demo content, UNVERIFIED by a teacher", reviewedAt: new Date() },
    });
    await publishVersion(version.id, admin.id);
  }
  console.log("Seed complete. Demo accounts: admin@, teacher@, learner@, parent@jifunze.ac.ke (see README).");
}

main()
  .catch((error: unknown) => {
    console.error(`Seed failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
