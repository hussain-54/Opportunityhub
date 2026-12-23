import { getSql } from "@/lib/db";
import { isR2Configured, uploadPrivateObject, R2_BUCKET } from "@/lib/r2";
import { r2KeyRef, resolveStoredMediaUrl } from "@/lib/media-url";
import { validateAdminImageFile } from "@/lib/image-upload-limits";

export async function uploadImage(
  file: File,
  opts?: { alt?: string; recordMedia?: boolean; userId?: string },
): Promise<{ key: string; ref: string; url: string }> {
  if (!isR2Configured()) {
    throw new Error(
      "R2 not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET on the server.",
    );
  }
  const invalid = validateAdminImageFile(file);
  if (invalid) throw new Error(invalid);
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;
  const buf = Buffer.from(await file.arrayBuffer());
  const contentType = file.type || "application/octet-stream";
  await uploadPrivateObject(key, buf, contentType);
  const ref = r2KeyRef(key);
  const url = await resolveStoredMediaUrl(ref);

  if (opts?.recordMedia !== false) {
    try {
      const sql = getSql();
      await sql`
        insert into media (bucket, path, url, alt_text, mime_type, size_bytes, uploaded_by)
        values (
          ${R2_BUCKET},
          ${key},
          ${ref},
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

  return { key, ref, url: url ?? ref };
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
