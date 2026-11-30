import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth";
import { todo } from "../../shared/todo";
import { getLearnerReport } from "../progress/progress.service";
import * as schools from "./schools.service";

export const teacherRoutes = Router();
teacherRoutes.use(requireAuth, requireRole("TEACHER"));
teacherRoutes.get("/classrooms", async (req, res) => {
  res.json({ classrooms: await schools.teacherClassrooms(req.auth!.userId) });
});
teacherRoutes.get("/learners/:learnerId/report", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  res.json(await getLearnerReport(learnerId));
});
teacherRoutes.post(
  "/assignments",
  todo("JQ-703", "Backend", "Assign activities to a classroom (needs an assignments table)"),
);
teacherRoutes.post("/evidence", todo("JQ-408", "Curriculum", "Teacher-reviewed practical assessment evidence"));

export const parentRoutes = Router();
parentRoutes.use(requireAuth, requireRole("PARENT"));
parentRoutes.get("/children", async (req, res) => {
  res.json({ children: await schools.guardianChildren(req.auth!.userId) });
});
parentRoutes.get("/children/:learnerId/report", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  res.json(await getLearnerReport(learnerId));
});
