import { readFileSync } from "node:fs";
import { curriculumImportSchema } from "../../packages/validation/src/index";
import { prisma } from "../../apps/api/src/infrastructure/database/prisma";
import { hashPassword } from "../../apps/api/src/modules/auth/auth.service";
import {
  importCurriculum,
  publishVersion,
  reviewLesson,
} from "../../apps/api/src/modules/curriculum/curriculum.service";
import { ensureReferenceData } from "./reference-data";

if (process.env.NODE_ENV === "production") throw new Error("The demo seed must never run in production.");
const password = process.env.SEED_PASSWORD || "ChangeMe!123";

async function user(email: string, displayName: string, role: "LEARNER" | "TEACHER" | "PARENT" | "ADMIN") {
  const r = await prisma.role.upsert({ where: { name: role }, create: { name: role }, update: {} });
  return prisma.user.upsert({
    where: { email }, update: {},
    create: { email, displayName, passwordHash: await hashPassword(password), roles: { create: { roleId: r.id } } },
  });
}

async function main() {
  await ensureReferenceData(prisma);
  const admin = await user("admin@jifunze.test", "Demo Admin", "ADMIN");
  const teacher = await user("teacher@jifunze.test", "Demo Teacher", "TEACHER");
  const learner = await user("learner@jifunze.test", "Amani Demo", "LEARNER");
  const parent = await user("parent@jifunze.test", "Demo Parent", "PARENT");

  const school = await prisma.school.upsert({ where: { code: "DEMO" }, create: { code: "DEMO", name: "Demo Primary School" }, update: {} });
  const classroom = await prisma.classroom.upsert({
    where: { schoolId_name: { schoolId: school.id, name: "Grade 1 Blue" } },
    create: { schoolId: school.id, name: "Grade 1 Blue", gradeLevel: 1 }, update: {},
  });
  for (const [u, memberType] of [[teacher, "TEACHER"], [learner, "LEARNER"]] as const) {
    await prisma.schoolMembership.createMany({ data: [{ userId: u.id, schoolId: school.id, membershipType: memberType }], skipDuplicates: true });
    await prisma.classroomMember.createMany({ data: [{ userId: u.id, classroomId: classroom.id, memberType }], skipDuplicates: true });
  }
  await prisma.guardianRelationship.createMany({ data: [{ guardianId: parent.id, learnerId: learner.id, relationship: "Parent" }], skipDuplicates: true });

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
  // Import + approve + publish only on an empty database, so re-seeding never replaces live content.
  if ((await prisma.curriculumVersion.count()) === 0) {
    const data = curriculumImportSchema.parse(JSON.parse(readFileSync(new URL("./content/grade1-demo.json", import.meta.url), "utf8")));
    const version = await importCurriculum(data, admin.id);
    const demoLessons = await prisma.lesson.findMany({
      where: { outcome: { subStrand: { strand: { learningArea: { grade: { curriculumVersionId: version.id } } } } } },
      select: { id: true },
    });
    for (const lesson of demoLessons) {
      await reviewLesson(lesson.id, admin.id, { decision: "APPROVED", notes: "Demo seed approval" });
    }
    await publishVersion(version.id, admin.id);
  }
  console.log("Seed complete. Demo accounts: admin@, teacher@, learner@, parent@jifunze.test (see README).");
}

main().finally(() => prisma.$disconnect());
