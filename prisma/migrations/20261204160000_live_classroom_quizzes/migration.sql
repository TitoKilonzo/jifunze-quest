CREATE TYPE "LiveQuizStatus" AS ENUM ('LOBBY', 'ACTIVE', 'FINISHED');

CREATE TABLE "live_quizzes" (
    "id" TEXT NOT NULL,
    "classroom_id" TEXT NOT NULL,
    "activity_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "status" "LiveQuizStatus" NOT NULL DEFAULT 'LOBBY',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "live_quizzes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "live_quiz_participants" (
    "quiz_id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submitted_at" TIMESTAMP(3),
    "score" INTEGER,

    CONSTRAINT "live_quiz_participants_pkey" PRIMARY KEY ("quiz_id", "learner_id")
);

CREATE INDEX "live_quizzes_classroom_id_status_created_at_idx" ON "live_quizzes"("classroom_id", "status", "created_at");
CREATE INDEX "live_quiz_participants_learner_id_idx" ON "live_quiz_participants"("learner_id");

ALTER TABLE "live_quizzes" ADD CONSTRAINT "live_quizzes_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "live_quizzes" ADD CONSTRAINT "live_quizzes_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "live_quizzes" ADD CONSTRAINT "live_quizzes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "live_quiz_participants" ADD CONSTRAINT "live_quiz_participants_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "live_quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "live_quiz_participants" ADD CONSTRAINT "live_quiz_participants_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
