import express, { Router } from "express";
import { listPaginationQuerySchema, mediaUploadSchema } from "@jq/validation";
import { isObjectStorageConfigured } from "../../infrastructure/storage/s3";
import { AppError } from "../../shared/errors";
import * as media from "./media.service";

export const mediaAdminRoutes = Router();

mediaAdminRoutes.get("/status", (_req, res) => {
  res.json({ configured: isObjectStorageConfigured() });
});

mediaAdminRoutes.get("/", async (req, res) => {
  const query = listPaginationQuerySchema.parse(req.query);
  res.json(await media.listMediaAssets(query));
});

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

mediaAdminRoutes.delete("/:id", async (req, res) => {
  res.json(await media.deleteMediaAsset(String(req.params.id), req.auth!.userId));
});
