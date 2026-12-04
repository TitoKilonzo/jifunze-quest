import { Router } from "express";
import { teacherAssistantSchema } from "@jq/validation";
import { requireAuth, requirePasswordChanged, requireRole } from "../../middleware/auth";
import * as ai from "./ai.service";

/** JQ-608. Mounted under /teacher, next to the other teacher routes. */
export const teacherAssistantRoutes = Router();
teacherAssistantRoutes.use(requireAuth, requirePasswordChanged, requireRole("TEACHER"));
teacherAssistantRoutes.post("/assistant", async (req, res) => {
  const input = teacherAssistantSchema.parse(req.body);
  res.json(await ai.askTeacherAssistant({ userId: req.auth!.userId, displayName: req.auth!.displayName }, input));
});
