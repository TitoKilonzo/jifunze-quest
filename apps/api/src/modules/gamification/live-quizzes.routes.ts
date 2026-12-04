import { Router } from "express";
import { liveQuizCreateSchema, submitAttemptSchema } from "@jq/validation";
import { requireAuth, requirePasswordChanged, requireRole } from "../../middleware/auth";
import * as liveQuizzes from "./live-quizzes.service";

export const teacherLiveQuizRoutes = Router();
teacherLiveQuizRoutes.use(requireAuth, requirePasswordChanged, requireRole("TEACHER"));
teacherLiveQuizRoutes.get("/live-quizzes", async (req, res) => {
  res.json({ quizzes: await liveQuizzes.listTeacherLiveQuizzes(req.auth!.userId) });
});
teacherLiveQuizRoutes.post("/live-quizzes", async (req, res) => {
  const input = liveQuizCreateSchema.parse(req.body);
  res.status(201).json({ quiz: await liveQuizzes.createLiveQuiz(req.auth!.userId, input) });
});
teacherLiveQuizRoutes.get("/live-quizzes/:id", async (req, res) => {
  res.json({ quiz: await liveQuizzes.getTeacherLiveQuiz(req.auth!.userId, String(req.params.id)) });
});
teacherLiveQuizRoutes.post("/live-quizzes/:id/start", async (req, res) => {
  res.json(await liveQuizzes.startLiveQuiz(req.auth!.userId, String(req.params.id)));
});
teacherLiveQuizRoutes.post("/live-quizzes/:id/finish", async (req, res) => {
  res.json(await liveQuizzes.finishLiveQuiz(req.auth!.userId, String(req.params.id)));
});

export const learnerLiveQuizRoutes = Router();
learnerLiveQuizRoutes.use(requireAuth, requirePasswordChanged, requireRole("LEARNER"));
learnerLiveQuizRoutes.get("/live-quizzes", async (req, res) => {
  res.json(await liveQuizzes.listLearnerLiveQuizzes(req.auth!.userId));
});
learnerLiveQuizRoutes.post("/live-quizzes/:id/join", async (req, res) => {
  res.json(await liveQuizzes.joinLiveQuiz(req.auth!.userId, String(req.params.id)));
});
learnerLiveQuizRoutes.get("/live-quizzes/:id", async (req, res) => {
  res.json({ quiz: await liveQuizzes.getLearnerLiveQuiz(req.auth!.userId, String(req.params.id)) });
});
learnerLiveQuizRoutes.post("/live-quizzes/:id/submit", async (req, res) => {
  const { responses } = submitAttemptSchema.parse(req.body);
  res.json(await liveQuizzes.submitLiveQuiz(req.auth!.userId, String(req.params.id), responses));
});
