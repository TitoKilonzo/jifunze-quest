-- Additive migration for JQ-211 (stable_key), JQ-509 (opt-in leaderboard),
-- JQ-710 (contact_messages with retention), and JQ-805 (guardian consent + learner erasure).

CREATE TYPE "ContactMessageStatus" AS ENUM ('OPEN', 'REVIEWED', 'ARCHIVED');

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "leaderboard_opt_in" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "leaderboard_alias" TEXT,
  ADD COLUMN IF NOT EXISTS "erased_at" TIMESTAMP(3);

ALTER TABLE "guardian_relationships"
  ADD COLUMN IF NOT EXISTS "consent_granted" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "consent_recorded_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "consent_note" TEXT;

ALTER TABLE "activities"
  ADD COLUMN IF NOT EXISTS "stable_key" TEXT;

CREATE INDEX IF NOT EXISTS "activities_stable_key_idx" ON "activities"("stable_key");

CREATE TABLE IF NOT EXISTS "contact_messages" (
  "id" TEXT NOT NULL,
  "sender_role" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "status" "ContactMessageStatus" NOT NULL DEFAULT 'OPEN',
  "retention_expires_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_at" TIMESTAMP(3),
  "reviewed_by_id" TEXT,

  CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "contact_messages_status_created_at_idx" ON "contact_messages"("status", "created_at");
CREATE INDEX IF NOT EXISTS "contact_messages_retention_expires_at_idx" ON "contact_messages"("retention_expires_at");

ALTER TABLE "contact_messages"
  ADD CONSTRAINT "contact_messages_reviewed_by_id_fkey"
  FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
