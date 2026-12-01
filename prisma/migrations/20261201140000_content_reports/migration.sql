CREATE TYPE "ReportContentType" AS ENUM ('LESSON', 'ACTIVITY', 'QUESTION');
CREATE TYPE "ContentReportStatus" AS ENUM ('OPEN', 'RESOLVED', 'DISMISSED');
CREATE TYPE "ContentReportReason" AS ENUM ('INCORRECT', 'INAPPROPRIATE', 'UNSAFE', 'OTHER');

CREATE TABLE "content_reports" (
    "id" TEXT NOT NULL,
    "reporter_id" TEXT NOT NULL,
    "content_type" "ReportContentType" NOT NULL,
    "content_id" TEXT NOT NULL,
    "reason" "ContentReportReason" NOT NULL,
    "details" TEXT,
    "status" "ContentReportStatus" NOT NULL DEFAULT 'OPEN',
    "moderation_note" TEXT,
    "moderated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moderated_at" TIMESTAMP(3),
    CONSTRAINT "content_reports_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "content_reports_status_created_at_idx" ON "content_reports"("status", "created_at");
CREATE INDEX "content_reports_content_type_content_id_idx" ON "content_reports"("content_type", "content_id");

ALTER TABLE "content_reports"
ADD CONSTRAINT "content_reports_reporter_id_fkey"
FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "content_reports"
ADD CONSTRAINT "content_reports_moderated_by_id_fkey"
FOREIGN KEY ("moderated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
