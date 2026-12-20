import { isR2Configured, signedGetUrl } from "@/lib/r2";

const R2_PREFIX = "r2:";

/** Stable DB value for a private R2 object (never an expiring signed URL). */
export function r2KeyRef(key: string): string {
  const k = key.replace(/^r2:/, "").replace(/^\/+/, "");
  return `${R2_PREFIX}${k}`;
}

export function parseR2Key(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (s.startsWith(R2_PREFIX)) return s.slice(R2_PREFIX.length);
  return null;
}

export function isR2MediaRef(raw: string | null | undefined): boolean {
  return Boolean(parseR2Key(raw));
}

/**
 * Resolve a stored image value for display.
 * - `r2:key` → fresh signed URL (server-only; requires R2 env)
 * - http(s) / absolute path / seed filename → returned as-is for client resolveImage
 */
export async function resolveStoredMediaUrl(
  raw: string | null | undefined,
): Promise<string | null> {
  if (raw == null || !String(raw).trim()) return null;
  const key = parseR2Key(raw);
  if (!key) return String(raw).trim();
  if (!isR2Configured()) {
    // Graceful degrade: public pages keep working; image simply omitted.
    console.warn("[media] R2 not configured; cannot sign", key);
    return null;
  }
  try {
    return await signedGetUrl(key);
  } catch (err) {
    console.error("[media] failed to sign R2 object", key, err);
    return null;
  }
}
