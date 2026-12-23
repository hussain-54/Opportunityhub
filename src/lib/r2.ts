import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ADMIN_IMAGE_MAX_BYTES, ADMIN_IMAGE_TYPES } from "@/lib/image-upload-limits";

const BUCKET = process.env.R2_BUCKET || "opportunity-images";
const SIGNED_TTL_SECONDS = 60 * 60; // 1 hour (replaces 50-year Supabase URLs)

function requireR2Env() {
  const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY are required");
  }
  return { accountId, accessKeyId, secretAccessKey };
}

export function getR2Client(): S3Client {
  const { accountId, accessKeyId, secretAccessKey } = requireR2Env();
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export function isR2Configured(): boolean {
  try {
    requireR2Env();
    return true;
  } catch {
    return false;
  }
}

const ALLOWED_TYPES = new Set<string>(ADMIN_IMAGE_TYPES);
const MAX_BYTES = ADMIN_IMAGE_MAX_BYTES;

export async function uploadPrivateObject(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
): Promise<{ key: string; bucket: string }> {
  if (!ALLOWED_TYPES.has(contentType)) {
    throw new Error("Unsupported file type");
  }
  if (body.byteLength > MAX_BYTES) {
    throw new Error("File too large (max 8MB)");
  }
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
  return { key, bucket: BUCKET };
}

export async function deletePrivateObject(key: string): Promise<void> {
  const client = getR2Client();
  await client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export async function signedGetUrl(key: string, expiresIn = SIGNED_TTL_SECONDS): Promise<string> {
  const client = getR2Client();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn });
}

export { BUCKET as R2_BUCKET, SIGNED_TTL_SECONDS };
