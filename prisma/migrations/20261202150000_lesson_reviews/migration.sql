-- JQ-208: per-lesson content review and approval. Additive only: one new table, no change to existing ones.
CREATE TABLE "lesson_reviews" (
    "id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "reviewer_id" TEXT NOT NULL,
    "decision" "ReviewDecision" NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lesson_reviews_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "lesson_reviews_lesson_id_created_at_idx" ON "lesson_reviews"("lesson_id", "created_at");

ALTER TABLE "lesson_reviews" ADD CONSTRAINT "lesson_reviews_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lesson_reviews" ADD CONSTRAINT "lesson_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
