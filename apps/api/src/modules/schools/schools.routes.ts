import { Router } from "express";
import { requireAuth, requirePasswordChanged, requireRole } from "../../middleware/auth";
import { practicalEvidenceSchema } from "@jq/validation";
import { todo } from "../../shared/todo";
import { getLearnerReport } from "../progress/progress.service";
import * as schools from "./schools.service";
import * as evidence from "../assessments/evidence.service";

export const teacherRoutes = Router();
teacherRoutes.use(requireAuth, requirePasswordChanged, requireRole("TEACHER"));
teacherRoutes.get("/classrooms", async (req, res) => {
  res.json({ classrooms: await schools.teacherClassrooms(req.auth!.userId) });
});
teacherRoutes.get("/learners/:learnerId/report", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  res.json(await getLearnerReport(learnerId));
});
teacherRoutes.get("/learners/:learnerId/outcomes", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  res.json({ outcomes: await evidence.learnerOutcomes(learnerId) });
});
teacherRoutes.post("/learners/:learnerId/evidence", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  const input = practicalEvidenceSchema.parse(req.body);
  const record = await evidence.addPracticalEvidence(req.auth!.userId, learnerId, input);
  res.status(201).json({ evidence: record });
});
teacherRoutes.post(
  "/assignments",
  todo("JQ-703", "Backend", "Assign activities to a classroom (needs an assignments table)"),
);

export const parentRoutes = Router();
parentRoutes.use(requireAuth, requirePasswordChanged, requireRole("PARENT"));
parentRoutes.get("/children", async (req, res) => {
  res.json({ children: await schools.guardianChildren(req.auth!.userId) });
});
parentRoutes.get("/children/:learnerId/report", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  res.json(await getLearnerReport(learnerId));
});
