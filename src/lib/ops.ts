import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export type AdPlacement = "leaderboard" | "rectangle" | "skyscraper" | "in-article" | "home_top" | "sidebar" | "footer";

const PLACEMENT_ALIASES: Record<string, string[]> = {
  leaderboard: ["leaderboard", "home_top"],
  rectangle: ["rectangle", "sidebar"],
  skyscraper: ["skyscraper", "sidebar"],
  "in-article": ["in-article", "in_article"],
  home_top: ["home_top", "leaderboard"],
  sidebar: ["sidebar", "rectangle"],
  footer: ["footer"],
};

export async function listActiveAds(placement: AdPlacement) {
  const keys = PLACEMENT_ALIASES[placement] ?? [placement];
  const { data } = await supabase
    .from("ad_slots")
    .select("*")
    .eq("is_active", true)
    .in("placement", keys)
    .order("sort_order");
  const now = Date.now();
  return (data ?? []).filter((row) => {
    if (row.starts_at && new Date(row.starts_at).getTime() > now) return false;
    if (row.ends_at && new Date(row.ends_at).getTime() < now) return false;
    return true;
  });
}

export async function listActivePartners() {
  const { data } = await supabase
    .from("partners")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");
  return data ?? [];
}

export async function getSiteSetting<T = Json>(key: string): Promise<T | null> {
  const { data } = await supabase.from("site_settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? null;
}

export async function writeAuditLog(input: {
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  diff?: Json | null;
}) {
  await supabase.from("audit_logs").insert({
    actor_id: input.actorId ?? null,
    action: input.action,
    entity: input.entity,
    entity_id: input.entityId ?? null,
    diff: input.diff ?? null,
  });
}

export function normalizeRedirectPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return "/";
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : withSlash;
}
