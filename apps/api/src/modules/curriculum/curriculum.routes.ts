import { Router } from "express";
import { z } from "zod";
import { curriculumImportSchema, lessonReviewSchema } from "@jq/validation";
import { todo } from "../../shared/todo";
import * as curriculum from "./curriculum.service";

/** Mounted under /admin/curriculum, which already requires the ADMIN role. */
export const curriculumAdminRoutes = Router();
curriculumAdminRoutes.get("/versions", async (_req, res) => {
  res.json({ versions: await curriculum.listVersions() });
});
curriculumAdminRoutes.post("/import", async (req, res) => {
  const version = await curriculum.importCurriculum(curriculumImportSchema.parse(req.body), req.auth!.userId);
  res.status(201).json({ version });
});
curriculumAdminRoutes.post("/versions/:id/publish", async (req, res) => {
  res.json({ version: await curriculum.publishVersion(String(req.params.id), req.auth!.userId) });
});
curriculumAdminRoutes.post(
  "/competencies",
  todo("JQ-206", "Curriculum", "Manage competencies and values and map them to outcomes"),
);
curriculumAdminRoutes.get("/lessons", async (req, res) => {
  const { versionId } = z.object({ versionId: z.string().trim().min(1).max(64).optional() }).parse(req.query);
  res.json({ lessons: await curriculum.listLessonsForReview(versionId) });
});
curriculumAdminRoutes.post("/lessons/:id/review", async (req, res) => {
  const input = lessonReviewSchema.parse(req.body);
  res.json({ review: await curriculum.reviewLesson(String(req.params.id), req.auth!.userId, input) });
});
