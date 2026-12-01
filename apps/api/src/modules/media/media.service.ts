import { randomUUID } from "node:crypto";
import type { MediaUploadInput } from "@jq/validation";
import { prisma } from "../../infrastructure/database/prisma";
import { isObjectStorageConfigured, privateMediaUrl, uploadPrivateMedia } from "../../infrastructure/storage/s3";
import { AppError, notFound } from "../../shared/errors";

export function isValidMediaSignature(contentType: string, bytes: Buffer) {
  if (contentType === "image/jpeg")
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (contentType === "image/webp")
    return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (contentType === "audio/mpeg")
    return (
      bytes.toString("ascii", 0, 3) === "ID3" || (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0)
    );
  if (contentType === "audio/ogg") return bytes.toString("ascii", 0, 4) === "OggS";
  if (contentType === "audio/wav")
    return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WAVE";
  return false;
}

export async function createMediaUpload(uploadedById: string, input: MediaUploadInput) {
  if (!isObjectStorageConfigured()) {
    throw new AppError(503, "MEDIA_STORAGE_UNAVAILABLE", "Media storage is not configured");
  }
  return prisma.mediaAsset.create({
    data: {
      objectKey: `media/${randomUUID()}`,
      mediaType: input.mediaType,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
      altText: input.mediaType === "IMAGE" ? input.altText : null,
      transcript: input.mediaType === "AUDIO" ? input.transcript : null,
      uploadedById,
    },
    select: {
      id: true,
      mediaType: true,
      contentType: true,
      sizeBytes: true,
      altText: true,
      transcript: true,
      status: true,
    },
  });
}

export async function uploadMediaContent(assetId: string, uploadedById: string, contentType: string, bytes: Buffer) {
  const asset = await prisma.mediaAsset.findFirst({ where: { id: assetId, uploadedById } });
  if (!asset) throw notFound("Media upload");
  if (asset.status !== "PENDING") throw new AppError(409, "UPLOAD_COMPLETE", "This media upload is already complete");
  if (contentType !== asset.contentType || bytes.byteLength !== asset.sizeBytes) {
    throw new AppError(400, "MEDIA_METADATA_MISMATCH", "Uploaded media does not match its declared type and size");
  }
  if (!isValidMediaSignature(contentType, bytes)) {
    throw new AppError(415, "UNSUPPORTED_MEDIA", "The file content does not match the declared media type");
  }

  await uploadPrivateMedia({ objectKey: asset.objectKey, contentType: asset.contentType, bytes });
  return prisma.mediaAsset.update({
    where: { id: asset.id },
    data: { status: "READY" },
    select: {
      id: true,
      mediaType: true,
      contentType: true,
      sizeBytes: true,
      altText: true,
      transcript: true,
      status: true,
    },
  });
}

export async function signedMediaUrl(asset: { objectKey: string; contentType: string; status: string }) {
  if (asset.status !== "READY") throw new AppError(503, "MEDIA_NOT_READY", "Media content is not available");
  return privateMediaUrl({ objectKey: asset.objectKey, contentType: asset.contentType });
}
