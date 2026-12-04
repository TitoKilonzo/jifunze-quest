-- CreateEnum
CREATE TYPE "ErasureStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED');

-- AlterTable
ALTER TABLE "lessons"
ADD COLUMN IF NOT EXISTS "review_note" TEXT,
ADD COLUMN IF NOT EXISTS "reviewed_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "notifications"
ADD COLUMN IF NOT EXISTS "type" TEXT NOT NULL DEFAULT 'SYSTEM',
ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'system',
ADD COLUMN IF NOT EXISTS "channel" TEXT NOT NULL DEFAULT 'IN_APP';

-- AlterTable
ALTER TABLE "notification_preferences"
ADD COLUMN IF NOT EXISTS "email_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "assignment_alerts" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "result_alerts" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS "erasure_alerts" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "contact_messages"
ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS "phone" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "sender_role" DROP NOT NULL,
ALTER COLUMN "topic" DROP NOT NULL;

-- CreateTable
CREATE TABLE IF NOT EXISTS "erasure_requests" (
    "id" TEXT NOT NULL,
    "guardian_id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "status" "ErasureStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "erasure_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "consent_records" (
    "id" TEXT NOT NULL,
    "guardian_id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "policy_version" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "note" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "erasure_requests_status_created_at_idx" ON "erasure_requests"("status", "created_at");
CREATE INDEX IF NOT EXISTS "erasure_requests_learner_id_idx" ON "erasure_requests"("learner_id");
CREATE INDEX IF NOT EXISTS "erasure_requests_guardian_id_idx" ON "erasure_requests"("guardian_id");
CREATE INDEX IF NOT EXISTS "consent_records_guardian_id_learner_id_recorded_at_idx" ON "consent_records"("guardian_id", "learner_id", "recorded_at");

-- AddForeignKey
ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "erasure_requests" ADD CONSTRAINT "erasure_requests_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
