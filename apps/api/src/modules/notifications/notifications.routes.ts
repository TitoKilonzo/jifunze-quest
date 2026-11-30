import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { todo } from "../../shared/todo";

export const notificationRoutes = Router();
notificationRoutes.use(requireAuth);
notificationRoutes.get("/", todo("JQ-708", "Backend", "In-app notifications and preferences (needs new tables)"));
