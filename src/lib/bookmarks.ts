import { supabase } from "@/integrations/supabase/client";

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

export async function fetchCloudSavedOpportunityIds(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("bookmarks")
    .select("opportunity_id")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((r) => r.opportunity_id);
}

export async function fetchCloudSavedSlugs(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("bookmarks")
    .select("opportunity_id, opportunities(slug)")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? [])
    .map((r: any) => r.opportunities?.slug as string | undefined)
    .filter(Boolean) as string[];
}

export async function toggleCloudBookmark(userId: string, opportunityId: string): Promise<boolean> {
  const { data: existing } = await supabase
    .from("bookmarks")
    .select("opportunity_id")
    .eq("user_id", userId)
    .eq("opportunity_id", opportunityId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("bookmarks")
      .delete()
      .eq("user_id", userId)
      .eq("opportunity_id", opportunityId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from("bookmarks").insert({
    user_id: userId,
    opportunity_id: opportunityId,
  });
  if (error) throw error;
  return true;
}

/** Merge localStorage slugs into cloud bookmarks after login (by resolving slug → id). */
export async function syncLocalBookmarksToCloud(
  userId: string,
  slugToId: Record<string, string>,
): Promise<string[]> {
  const local = readLocal();
  const cloud = await fetchCloudSavedSlugs(userId).catch(() => [] as string[]);
  const merged = [...new Set([...local, ...cloud])];

  for (const slug of local) {
    const id = slugToId[slug];
    if (!id || cloud.includes(slug)) continue;
    await supabase.from("bookmarks").upsert(
      { user_id: userId, opportunity_id: id },
      { onConflict: "user_id,opportunity_id" },
    );
  }

  writeLocal(merged);
  return merged;
}
