import { Router } from "express";
import { todo } from "../../shared/todo";

/** Mounted under /admin. */
export const analyticsAdminRoutes = Router();
analyticsAdminRoutes.get("/analytics", todo("JQ-707", "QA & DevOps", "Aggregated, de-identified platform metrics"));
