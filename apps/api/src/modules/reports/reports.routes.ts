import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { contentReportModerationSchema, contentReportSchema } from "@jq/validation";
import { requireAuth, requirePasswordChanged } from "../../middleware/auth";
import * as reports from "./reports.service";

export const contentReportRoutes = Router();
contentReportRoutes.use(requireAuth, requirePasswordChanged);

const reportLimit = rateLimit({
  windowMs: 60 * 60_000,
  limit: 5,
  keyGenerator: (req) => req.auth!.userId,
  message: { error: { code: "RATE_LIMITED", message: "Too many content reports. Try again later." } },
});

contentReportRoutes.post("/", reportLimit, async (req, res) => {
  const input = contentReportSchema.parse(req.body);
  const report = await reports.createContentReport(req.auth!.userId, input);
  res.status(201).json({ report });
});

export const contentReportAdminRoutes = Router();
contentReportAdminRoutes.get("/", async (_req, res) => {
  res.json({ reports: await reports.listContentReports() });
});
contentReportAdminRoutes.post("/:id/moderate", async (req, res) => {
  const input = contentReportModerationSchema.parse(req.body);
  const report = await reports.moderateContentReport(String(req.params.id), req.auth!.userId, input);
  res.json({ report });
});
