import { Router } from "express";
import {
  adminUserCreateSchema,
  classroomCreateSchema,
  classroomEnrollmentSchema,
  schoolCreateSchema,
} from "@jq/validation";
import { todo } from "../../shared/todo";
import * as schools from "../schools/admin.service";
import { createAdminUser } from "./users.service";

/** Mounted under /admin, which already requires the ADMIN role. */
export const userAdminRoutes = Router();
userAdminRoutes.get("/users", todo("JQ-107", "Backend", "List and search users (paginated)"));
userAdminRoutes.post("/users", async (req, res) => {
  const input = adminUserCreateSchema.parse(req.body);
  const user = await createAdminUser(input, req.auth!.userId);
  res.status(201).json({ user });
});
userAdminRoutes.get("/schools", async (_req, res) => {
  res.json({ schools: await schools.listSchools() });
});
userAdminRoutes.post("/schools", async (req, res) => {
  const input = schoolCreateSchema.parse(req.body);
  res.status(201).json({ school: await schools.createSchool(input, req.auth!.userId) });
});
userAdminRoutes.post("/schools/:schoolId/classrooms", async (req, res) => {
  const input = classroomCreateSchema.parse(req.body);
  res
    .status(201)
    .json({ classroom: await schools.createClassroom(String(req.params.schoolId), input, req.auth!.userId) });
});
userAdminRoutes.post("/classrooms/:classroomId/enrolments", async (req, res) => {
  const input = classroomEnrollmentSchema.parse(req.body);
  const member = await schools.enrollClassroomMember(String(req.params.classroomId), input, req.auth!.userId);
  res.status(201).json({ member });
});
userAdminRoutes.delete("/classrooms/:classroomId/enrolments/:userId", async (req, res) => {
  await schools.removeClassroomMember(String(req.params.classroomId), String(req.params.userId), req.auth!.userId);
  res.status(204).end();
});
