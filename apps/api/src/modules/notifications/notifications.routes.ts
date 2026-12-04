import { Router } from "express";
import { listPaginationQuerySchema, notificationPreferenceSchema } from "@jq/validation";
import { requireAuth, requirePasswordChanged } from "../../middleware/auth";
import * as notifications from "./notifications.service";

export const notificationRoutes = Router();
notificationRoutes.use(requireAuth, requirePasswordChanged);
notificationRoutes.get("/", async (req, res) => {
  const query = listPaginationQuerySchema.parse(req.query);
  res.json(await notifications.listNotifications(req.auth!.userId, query));
});
notificationRoutes.post("/preferences", async (req, res) => {
  const input = notificationPreferenceSchema.parse(req.body);
  res.json({ preference: await notifications.setNotificationPreference(req.auth!.userId, input) });
});
notificationRoutes.post("/:id/read", async (req, res) => {
  await notifications.markNotificationRead(req.auth!.userId, String(req.params.id));
  res.status(204).end();
});
