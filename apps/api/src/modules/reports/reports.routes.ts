import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  contactMessageStatusSchema,
  contentReportModerationSchema,
  contentReportSchema,
  listPaginationQuerySchema,
} from "@jq/validation";
import { requireAuth, requirePasswordChanged } from "../../middleware/auth";
import * as reports from "./reports.service";
import * as contact from "./contact.service";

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
contentReportAdminRoutes.get("/", async (req, res) => {
  const query = listPaginationQuerySchema.parse(req.query);
  res.json(await reports.listContentReports(query));
});
contentReportAdminRoutes.post("/:id/moderate", async (req, res) => {
  const input = contentReportModerationSchema.parse(req.body);
  const report = await reports.moderateContentReport(String(req.params.id), req.auth!.userId, input);
  res.json({ report });
});

/** JQ-710: admin inbox for site contact messages (excluding expired records). */
export const contactAdminRoutes = Router();
contactAdminRoutes.get("/", async (req, res) => {
  const query = listPaginationQuerySchema.parse(req.query);
  res.json(await contact.listContactMessages(query));
});
contactAdminRoutes.patch("/:id", async (req, res) => {
  const input = contactMessageStatusSchema.parse(req.body);
  const message = await contact.updateContactMessageStatus(String(req.params.id), input.status, req.auth!.userId);
  res.json({ message });
});
