import { Router } from "express";
import {
  leaderboardPreferenceSchema,
  listPaginationQuerySchema,
  submitAttemptSchema,
  tutorSchema,
} from "@jq/validation";
import { requireAuth, requirePasswordChanged, requireRole } from "../../middleware/auth";
import { env } from "../../config/env";
import { publishedTree } from "../curriculum/curriculum.service";
import { learnerGradeLevels } from "../schools/schools.service";
import { getAttemptResult, startAttempt, submitAttempt } from "../assessments/assessment.service";
import { getLearnerReport } from "../progress/progress.service";
import { askTutor } from "../ai/ai.service";
import { listAchievements, listQuests } from "../gamification/gamification.service";
import { listLearnerChallenges } from "../gamification/challenges.service";
import { getLearnerLeaderboard, updateLeaderboardPreference } from "../gamification/leaderboard.service";
import { listLearnerAssignments } from "../schools/assignments.service";
import { learnerConsentPurposes } from "../schools/consent-policy";
import { z } from "zod";
import { AVATAR_KEYS, chooseAvatar, companionState } from "../gamification/companion";
import * as learning from "./learning.service";

export const learnerRoutes = Router();
learnerRoutes.use(requireAuth, requirePasswordChanged, requireRole("LEARNER"));

learnerRoutes.get("/curriculum", async (req, res) => {
  res.json({ grades: await publishedTree(await learnerGradeLevels(req.auth!.userId)) });
});
learnerRoutes.get("/lessons/:id", async (req, res) => {
  const id = String(req.params.id);
  const consent = await learnerConsentPurposes(req.auth!.userId);
  const lesson = await learning.getLessonForLearner(id, req.auth!.userId, consent);
  if (consent.learning_progress) await learning.markLessonStarted(req.auth!.userId, id);
  res.json({ lesson });
});
learnerRoutes.get("/tutor-status", async (req, res) => {
  const consent = await learnerConsentPurposes(req.auth!.userId);
  res.json({ enabled: env.AI_TUTOR_ENABLED && consent.ai_tutor });
});
learnerRoutes.post("/activities/:id/attempts", async (req, res) => {
  res.status(201).json({ attempt: await startAttempt(String(req.params.id), req.auth!.userId) });
});
learnerRoutes.post("/attempts/:id/submit", async (req, res) => {
  const { responses } = submitAttemptSchema.parse(req.body);
  res.json(await submitAttempt(String(req.params.id), req.auth!.userId, responses));
});
learnerRoutes.get("/attempts/:id/result", async (req, res) => {
  res.json({ attempt: await getAttemptResult(String(req.params.id), req.auth!.userId) });
});
learnerRoutes.get("/companion", async (req, res) => {
  res.json(await companionState(req.auth!.userId));
});
learnerRoutes.put("/avatar", async (req, res) => {
  const { key } = z.object({ key: z.enum(AVATAR_KEYS) }).strict().parse(req.body);
  res.json(await chooseAvatar(req.auth!.userId, key));
});
learnerRoutes.get("/progress", async (req, res) => {
  res.json(await getLearnerReport(req.auth!.userId));
});
learnerRoutes.post("/lessons/:id/tutor", async (req, res) => {
  const { question } = tutorSchema.parse(req.body);
  res.json(await askTutor(req.auth!, String(req.params.id), question));
});
learnerRoutes.get("/achievements", async (req, res) => {
  res.json(await listAchievements(req.auth!.userId));
});
learnerRoutes.get("/challenges", async (req, res) => {
  res.json(await listLearnerChallenges(req.auth!.userId));
});
learnerRoutes.get("/assignments", async (req, res) => {
  const query = listPaginationQuerySchema.parse(req.query);
  res.json(await listLearnerAssignments(req.auth!.userId, query));
});
learnerRoutes.get("/quests", async (req, res) => {
  res.json(await listQuests(req.auth!.userId));
});
learnerRoutes.get("/leaderboard", async (req, res) => {
  res.json(await getLearnerLeaderboard(req.auth!.userId));
});
learnerRoutes.put("/leaderboard/preference", async (req, res) => {
  const input = leaderboardPreferenceSchema.parse(req.body);
  res.json(await updateLeaderboardPreference(req.auth!.userId, input));
});
