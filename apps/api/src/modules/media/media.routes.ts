import express, { Router } from "express";
import { mediaUploadSchema } from "@jq/validation";
import { AppError } from "../../shared/errors";
import * as media from "./media.service";

export const mediaAdminRoutes = Router();

mediaAdminRoutes.post("/uploads", async (req, res) => {
  const input = mediaUploadSchema.parse(req.body);
  const asset = await media.createMediaUpload(req.auth!.userId, input);
  res.status(201).json({ asset });
});

mediaAdminRoutes.put("/uploads/:id/content", express.raw({ type: "*/*", limit: "15mb" }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.get("content-encoding")) {
    throw new AppError(400, "INVALID_MEDIA_BODY", "Upload must be an uncompressed binary file");
  }
  const asset = await media.uploadMediaContent(
    String(req.params.id),
    req.auth!.userId,
    req.get("content-type") ?? "",
    req.body,
  );
  res.json({ asset });
});
