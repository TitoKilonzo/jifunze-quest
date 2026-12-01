CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'AUDIO');
CREATE TYPE "MediaStatus" AS ENUM ('PENDING', 'READY');

CREATE TABLE "media_assets" (
    "id" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "media_type" "MediaType" NOT NULL,
    "content_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "alt_text" TEXT,
    "transcript" TEXT,
    "status" "MediaStatus" NOT NULL DEFAULT 'PENDING',
    "uploaded_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "questions" ADD COLUMN "media_asset_id" TEXT;

CREATE UNIQUE INDEX "media_assets_object_key_key" ON "media_assets"("object_key");
CREATE INDEX "media_assets_status_created_at_idx" ON "media_assets"("status", "created_at");
CREATE INDEX "questions_media_asset_id_idx" ON "questions"("media_asset_id");

ALTER TABLE "media_assets"
ADD CONSTRAINT "media_assets_uploaded_by_id_fkey"
FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "questions"
ADD CONSTRAINT "questions_media_asset_id_fkey"
FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
