import { Router } from "express";
import { challengeCreateSchema } from "@jq/validation";
import { requireAuth, requirePasswordChanged, requireRole } from "../../middleware/auth";
import * as challenges from "./challenges.service";

/** JQ-508. Mounted under /teacher, next to the other teacher routes. */
export const teacherChallengeRoutes = Router();
teacherChallengeRoutes.use(requireAuth, requirePasswordChanged, requireRole("TEACHER"));
teacherChallengeRoutes.post("/challenges", async (req, res) => {
  const input = challengeCreateSchema.parse(req.body);
  res.status(201).json({ challenge: await challenges.createChallenge(req.auth!.userId, input) });
});
teacherChallengeRoutes.get("/classrooms/:classroomId/challenges", async (req, res) => {
  res.json(await challenges.listClassroomChallenges(req.auth!.userId, String(req.params.classroomId)));
});
teacherChallengeRoutes.get("/challenges/:id/results", async (req, res) => {
  res.json(await challenges.challengeResults(req.auth!.userId, String(req.params.id)));
});
