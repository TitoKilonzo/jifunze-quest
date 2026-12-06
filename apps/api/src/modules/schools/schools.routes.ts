import { Router } from "express";
import { requireAuth, requirePasswordChanged, requireRole } from "../../middleware/auth";
import {
  assignmentCreateSchema,
  guardianAddChildSchema,
  guardianConsentSchema,
  listPaginationQuerySchema,
  practicalEvidenceSchema,
  retakeGrantSchema,
} from "@jq/validation";
import { getLearnerReport } from "../progress/progress.service";
import * as schools from "./schools.service";
import * as evidence from "../assessments/evidence.service";
import * as assessments from "../assessments/assessment.service";
import * as assignments from "./assignments.service";

export const teacherRoutes = Router();
teacherRoutes.use(requireAuth, requirePasswordChanged, requireRole("TEACHER"));
teacherRoutes.get("/classrooms", async (req, res) => {
  const query = listPaginationQuerySchema.parse(req.query);
  res.json(await schools.teacherClassrooms(req.auth!.userId, query));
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
teacherRoutes.get("/learners/:learnerId/retakes", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  res.json({ retakes: await assessments.getLearnerRetakeSummary(learnerId) });
});
teacherRoutes.post("/learners/:learnerId/retakes", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  const input = retakeGrantSchema.parse(req.body);
  const grant = await assessments.grantExtraTries(req.auth!.userId, learnerId, input);
  res.status(201).json({ grant });
});
teacherRoutes.get("/assignments", async (req, res) => {
  const query = listPaginationQuerySchema.parse(req.query);
  res.json(await assignments.listTeacherAssignments(req.auth!.userId, query));
});
teacherRoutes.post("/assignments", async (req, res) => {
  const input = assignmentCreateSchema.parse(req.body);
  const assignment = await assignments.createAssignment(req.auth!.userId, input);
  res.status(201).json({ assignment });
});

export const parentRoutes = Router();
parentRoutes.use(requireAuth, requirePasswordChanged, requireRole("PARENT"));
parentRoutes.get("/children", async (req, res) => {
  res.json({ children: await schools.guardianChildren(req.auth!.userId) });
});
parentRoutes.post("/children", async (req, res) => {
  res.status(201).json(await schools.guardianAddChild(req.auth!.userId, guardianAddChildSchema.parse(req.body)));
});
parentRoutes.post("/children/:learnerId/reset-password", async (req, res) => {
  res.json(await schools.guardianResetChildPassword(req.auth!.userId, String(req.params.learnerId)));
});
parentRoutes.get("/children/:learnerId/report", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  res.json(await getLearnerReport(learnerId));
});
parentRoutes.post("/children/:learnerId/consent", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  const input = guardianConsentSchema.parse(req.body);
  res.json(await schools.updateGuardianConsent(req.auth!.userId, learnerId, input));
});
parentRoutes.post("/children/:learnerId/erasure-request", async (req, res) => {
  const learnerId = String(req.params.learnerId);
  await schools.assertCanViewLearner(req.auth!, learnerId);
  res.status(202).json(await schools.requestLearnerErasure(req.auth!.userId, learnerId));
});
