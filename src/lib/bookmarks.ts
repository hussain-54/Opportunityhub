/** Client-safe local bookmark helpers. Cloud ops live in public-actions / server handlers. */

const STORAGE_KEY = "futurebridge-saved-slugs";

function readLocal(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}

function writeLocal(slugs: string[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set(slugs)]));
}

export function getLocalSavedSlugs(): string[] {
  return readLocal();
}

export function isLocalSaved(slug: string): boolean {
  return readLocal().includes(slug);
}

export function toggleLocalSaved(slug: string): boolean {
  const current = readLocal();
  const next = current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug];
  writeLocal(next);
  return next.includes(slug);
}
