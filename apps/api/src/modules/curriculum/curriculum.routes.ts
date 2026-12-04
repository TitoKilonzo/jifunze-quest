import { Router } from "express";
import {
  curriculumCloneSchema,
  curriculumDraftEditSchema,
  curriculumImportSchema,
  lessonReviewSchema,
  listPaginationQuerySchema,
} from "@jq/validation";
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
curriculumAdminRoutes.post("/versions/:id/archive", async (req, res) => {
  res.json({ version: await curriculum.archiveVersion(String(req.params.id), req.auth!.userId) });
});
curriculumAdminRoutes.post("/versions/:id/clone", async (req, res) => {
  const input = curriculumCloneSchema.parse(req.body);
  res.status(201).json({ version: await curriculum.cloneVersionToDraft(String(req.params.id), input, req.auth!.userId) });
});
curriculumAdminRoutes.get("/lessons", async (req, res) => {
  const query = listPaginationQuerySchema.parse(req.query);
  res.json(await curriculum.listLessonsForReview(query));
});
curriculumAdminRoutes.patch("/lessons/:id", async (req, res) => {
  const input = curriculumDraftEditSchema.parse(req.body);
  res.json({ lesson: await curriculum.updateDraftLesson(String(req.params.id), input, req.auth!.userId) });
});
curriculumAdminRoutes.post("/lessons/:id/review", async (req, res) => {
  const input = lessonReviewSchema.parse(req.body);
  res.json({ lesson: await curriculum.reviewLesson(String(req.params.id), input, req.auth!.userId) });
});
curriculumAdminRoutes.post(
  "/competencies",
  todo("JQ-206", "Curriculum", "Manage competencies and values and map them to outcomes"),
);
