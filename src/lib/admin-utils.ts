import { supabase } from "@/integrations/supabase/client";

const BUCKET = "opportunity-images";
const FIFTY_YEARS_SECONDS = 60 * 60 * 24 * 365 * 50;

export async function uploadImage(
  file: File,
  opts?: { alt?: string; recordMedia?: boolean; userId?: string },
): Promise<string> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "jpg"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "31536000",
    upsert: false,
    contentType: file.type || undefined,
  });
  if (error) throw error;
  const { data, error: signErr } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, FIFTY_YEARS_SECONDS);
  if (signErr || !data) throw signErr ?? new Error("Failed to sign URL");

  if (opts?.recordMedia !== false) {
    await supabase
      .from("media")
      .insert({
        bucket: BUCKET,
        path,
        url: data.signedUrl,
        alt_text: opts?.alt ?? file.name,
        mime_type: file.type || null,
        size_bytes: file.size,
        uploaded_by: opts?.userId ?? null,
      })
      .then(({ error: mediaErr }) => {
        if (mediaErr) console.warn("[media] catalog insert skipped:", mediaErr.message);
      });
  }

  return data.signedUrl;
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
