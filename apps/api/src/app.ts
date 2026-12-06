import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import compression from "compression";
import express, { Router } from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { env, webOrigins } from "./config/env";
import { prisma } from "./infrastructure/database/prisma";
import { checkOrigin, requireAuth, requirePasswordChanged, requireRole } from "./middleware/auth";
import { errorHandler } from "./middleware/error";
import { requestContext } from "./middleware/request-context";
import { publicOutline } from "./modules/curriculum/curriculum.service";
import { authRoutes } from "./modules/auth/auth.routes";
import { learnerRoutes } from "./modules/learning/learner.routes";
import { teacherRoutes, parentRoutes } from "./modules/schools/schools.routes";
import { teacherChallengeRoutes } from "./modules/gamification/challenge.routes";
import { learnerLiveQuizRoutes, teacherLiveQuizRoutes } from "./modules/gamification/live-quizzes.routes";
import { curriculumAdminRoutes } from "./modules/curriculum/curriculum.routes";
import { aiAdminRoutes } from "./modules/ai/ai.routes";
import { teacherAssistantRoutes } from "./modules/ai/teacher-assistant.routes";
import { userAdminRoutes } from "./modules/users/users.routes";
import { analyticsAdminRoutes } from "./modules/analytics/analytics.routes";
import { notificationRoutes } from "./modules/notifications/notifications.routes";
import { contactMessageSchema } from "@jq/validation";
import { contentReportAdminRoutes, contentReportRoutes, contactAdminRoutes } from "./modules/reports/reports.routes";
import { submitContactMessage } from "./modules/reports/contact.service";
import { mediaAdminRoutes } from "./modules/media/media.routes";
import { isSmtpConfigured } from "./infrastructure/email/smtp";

export function createApp() {
  const app = express();
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(requestContext); // first, so every response (even a rate-limited one) carries X-Request-Id
  const mediaOrigin = env.S3_BUCKET
    ? env.S3_ENDPOINT
      ? new URL(env.S3_ENDPOINT).origin
      : env.S3_FORCE_PATH_STYLE
        ? `https://s3.${env.S3_REGION}.amazonaws.com`
        : `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com`
    : undefined;
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "img-src": ["'self'", "data:", ...(mediaOrigin ? [mediaOrigin] : [])],
          "media-src": ["'self'", ...(mediaOrigin ? [mediaOrigin] : [])],
          "frame-ancestors": ["'self'"],
        },
      },
    }),
  );
  // Auth replies carry session tokens, so they stay uncompressed (BREACH).
  app.use(compression({ filter: (req, res) => !req.path.startsWith("/api/v1/auth") && compression.filter(req, res) }));
  app.use(cors({ origin: webOrigins, credentials: true }));
  // High ceiling: many children in one school share an IP address.
  app.use(rateLimit({ windowMs: 60_000, limit: 600 }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(checkOrigin);
  app.use("/api", (_req, res, next) => {
    res.set("cache-control", "no-store");
    next();
  });

  app.get("/api/v1/health", async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok" });
  });

  app.get("/api/v1/public/curriculum", async (_req, res) => {
    // The same for every visitor and holds no user data, so it may be cached briefly.
    res.set("cache-control", "public, max-age=60");
    res.json(await publicOutline());
  });
  app.get("/api/v1/public/config", (_req, res) => {
    res.set("cache-control", "public, max-age=60");
    res.json({
      passwordResetEnabled: isSmtpConfigured(),
    });
  });

  const contactLimiter = rateLimit({
    windowMs: 60 * 60_000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many messages sent. Please wait before trying again." } },
  });
  app.post("/api/v1/public/contact", contactLimiter, async (req, res) => {
    const input = contactMessageSchema.parse(req.body);
    const saved = await submitContactMessage(input);
    res.status(201).json({
      ...saved,
      message: "Message sent. Thank you for reaching out.",
    });
  });

  const admin = Router();
  admin.use(requireAuth, requirePasswordChanged, requireRole("ADMIN"));
  admin.use("/curriculum", curriculumAdminRoutes);
  admin.use("/ai", aiAdminRoutes);
  admin.use("/content-reports", contentReportAdminRoutes);
  admin.use("/contact-messages", contactAdminRoutes);
  admin.use("/media", mediaAdminRoutes);
  // JQ-801: lets an administrator confirm that TRUST_PROXY gives the real client address.
  admin.get("/diagnostics/request-ip", (req, res) => {
    res.json({ ip: req.ip ?? null, trustProxy: env.TRUST_PROXY, forwardedFor: req.get("x-forwarded-for") ?? null });
  });
  admin.use(userAdminRoutes);
  admin.use(analyticsAdminRoutes);

  const v1 = Router();
  v1.use("/auth", authRoutes);
  v1.use("/learner", learnerRoutes);
  v1.use("/learner", learnerLiveQuizRoutes);
  v1.use("/teacher", teacherRoutes);
  v1.use("/teacher", teacherChallengeRoutes);
  v1.use("/teacher", teacherLiveQuizRoutes);
  v1.use("/teacher", teacherAssistantRoutes);
  v1.use("/parent", parentRoutes);
  v1.use("/admin", admin);
  v1.use("/notifications", notificationRoutes);
  v1.use("/reports", contentReportRoutes);
  app.use("/api/v1", v1);

  // Single-service hosting: serve the built web app (apps/web/dist) from this process, so the
  // browser sees one origin and the session cookie stays first-party. Skipped in development,
  // where Vite serves the web app and proxies /api here.
  const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/dist");
  if (existsSync(path.join(webDist, "index.html"))) {
    app.use("/assets", express.static(path.join(webDist, "assets"), { immutable: true, maxAge: "1y" }));
    app.use(express.static(webDist, { index: false, maxAge: "1h" }));
    app.get(/^\/(?!api(\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(webDist, "index.html"));
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "No such route" } });
  });
  app.use(errorHandler);
  return app;
}
