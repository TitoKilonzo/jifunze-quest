-- JQ-109, JQ-409, JQ-703: learner school-issued IDs, assignments, and teacher retake grants.
-- Additive only; existing partial index assessment_attempts_one_open is untouched.

ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN "school_issued_id" TEXT;
CREATE UNIQUE INDEX "users_school_issued_id_key" ON "users"("school_issued_id");

CREATE TABLE "assignments" (
    "id" TEXT NOT NULL,
    "classroom_id" TEXT NOT NULL,
    "activity_id" TEXT NOT NULL,
    "assigned_by_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "due_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "retake_grants" (
    "id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "activity_id" TEXT NOT NULL,
    "granted_by_id" TEXT NOT NULL,
    "extra_tries" INTEGER NOT NULL DEFAULT 1,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "retake_grants_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "assignments_classroom_id_due_at_idx" ON "assignments"("classroom_id", "due_at");
CREATE INDEX "retake_grants_learner_id_activity_id_idx" ON "retake_grants"("learner_id", "activity_id");

ALTER TABLE "assignments" ADD CONSTRAINT "assignments_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "retake_grants" ADD CONSTRAINT "retake_grants_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "retake_grants" ADD CONSTRAINT "retake_grants_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "retake_grants" ADD CONSTRAINT "retake_grants_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
