import { Router } from "express";
import { z } from "zod";
import { generateSchema, reviewSchema, summarizeSchema } from "@jq/validation";
import { todo } from "../../shared/todo";
import * as ai from "./ai.service";

/** Mounted under /admin/ai, which already requires the ADMIN role. */
export const aiAdminRoutes = Router();
aiAdminRoutes.get("/usage", async (req, res) => {
  const { days } = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) }).parse(req.query);
  res.json(await ai.aiUsageReport(days));
});
aiAdminRoutes.get("/generations", async (_req, res) => {
  res.json({ generations: await ai.listGenerations() });
});
aiAdminRoutes.post("/generations", async (req, res) => {
  const { outcomeId } = generateSchema.parse(req.body);
  res.status(201).json({ generation: await ai.generateQuestionDraft(outcomeId) });
});
aiAdminRoutes.post("/generations/:id/review", async (req, res) => {
  const { decision } = reviewSchema.parse(req.body);
  res.json({ review: await ai.reviewGeneration(String(req.params.id), req.auth!.userId, decision) });
});
aiAdminRoutes.post("/lesson-summaries", async (req, res) => {
  const { lessonId } = summarizeSchema.parse(req.body);
  res.status(201).json({ generation: await ai.generateLessonSummary(lessonId) });
});
aiAdminRoutes.post(
  "/teacher-assistant",
  todo("JQ-608", "AI & Gamification", "Teacher assistant (move to /teacher when built)"),
);
