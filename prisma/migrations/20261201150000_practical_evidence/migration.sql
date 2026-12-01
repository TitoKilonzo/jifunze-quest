CREATE TABLE "practical_evidence" (
    "id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "teacher_id" TEXT NOT NULL,
    "outcome_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "observation" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "practical_evidence_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "practical_evidence_learner_id_outcome_id_created_at_idx"
ON "practical_evidence"("learner_id", "outcome_id", "created_at");

ALTER TABLE "practical_evidence"
ADD CONSTRAINT "practical_evidence_learner_id_fkey"
FOREIGN KEY ("learner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "practical_evidence"
ADD CONSTRAINT "practical_evidence_teacher_id_fkey"
FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "practical_evidence"
ADD CONSTRAINT "practical_evidence_outcome_id_fkey"
FOREIGN KEY ("outcome_id") REFERENCES "learning_outcomes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
