import { getSql } from "@/lib/db";
import { isR2Configured, signedGetUrl, uploadPrivateObject, R2_BUCKET } from "@/lib/r2";

export async function uploadImage(
  file: File,
  opts?: { alt?: string; recordMedia?: boolean; userId?: string },
): Promise<string> {
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 is not configured (R2_ACCOUNT_ID / keys)");
  }
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;
  const buf = Buffer.from(await file.arrayBuffer());
  const contentType = file.type || "application/octet-stream";
  await uploadPrivateObject(path, buf, contentType);
  const url = await signedGetUrl(path);

  if (opts?.recordMedia !== false) {
    try {
      const sql = getSql();
      await sql`
        insert into media (bucket, path, url, alt_text, mime_type, size_bytes, uploaded_by)
        values (
          ${R2_BUCKET},
          ${path},
          ${url},
          ${opts?.alt ?? file.name},
          ${file.type || null},
          ${file.size},
          ${opts?.userId ?? null}
        )
      `;
    } catch (err) {
      console.warn("[media] catalog insert skipped:", err instanceof Error ? err.message : err);
    }
  }

  return url;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function parseLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}
