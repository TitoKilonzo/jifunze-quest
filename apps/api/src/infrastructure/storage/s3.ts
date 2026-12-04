import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors";

let client: S3Client | undefined;

export function isObjectStorageConfigured() {
  return Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
}

function s3Client() {
  if (!isObjectStorageConfigured()) {
    throw new AppError(503, "MEDIA_STORAGE_UNAVAILABLE", "Media storage is not configured");
  }
  client ??= new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT || undefined,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
  });
  return client;
}

export async function uploadPrivateMedia(input: { objectKey: string; contentType: string; bytes: Buffer }) {
  await s3Client().send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: input.objectKey,
      Body: input.bytes,
      ContentLength: input.bytes.byteLength,
      ContentType: input.contentType,
    }),
  );
}

export async function deletePrivateMedia(objectKey: string) {
  if (!isObjectStorageConfigured()) return;
  await s3Client().send(
    new DeleteObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: objectKey,
    }),
  );
}

export function privateMediaUrl(input: { objectKey: string; contentType: string }) {
  return getSignedUrl(
    s3Client(),
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: input.objectKey,
      ResponseContentType: input.contentType,
      ResponseContentDisposition: "inline",
    }),
    { expiresIn: 600 },
  );
}
