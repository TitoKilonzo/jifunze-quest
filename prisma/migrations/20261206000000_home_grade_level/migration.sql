-- A child added by a parent has no classroom yet; this is the grade they study at home.
ALTER TABLE "users" ADD COLUMN "home_grade_level" INTEGER;
ALTER TABLE "users" ADD CONSTRAINT "users_home_grade_level_check" CHECK ("home_grade_level" IS NULL OR "home_grade_level" BETWEEN 1 AND 9);
