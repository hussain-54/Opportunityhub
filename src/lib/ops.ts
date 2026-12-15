import { getSql } from "@/lib/db";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AdPlacement =
  | "leaderboard"
  | "rectangle"
  | "skyscraper"
  | "in-article"
  | "home_top"
  | "sidebar"
  | "footer";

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
  try {
    const sql = getSql();
    const data = await sql`
      select *
      from ad_slots
      where is_active = true
        and placement = any(${keys})
      order by sort_order
    `;
    const now = Date.now();
    return data.filter((row) => {
      if (row.starts_at && new Date(String(row.starts_at)).getTime() > now) return false;
      if (row.ends_at && new Date(String(row.ends_at)).getTime() < now) return false;
      return true;
    });
  } catch {
    return [];
  }
}

export async function listActivePartners() {
  try {
    const sql = getSql();
    return await sql`
      select *
      from partners
      where is_active = true
      order by sort_order
    `;
  } catch {
    return [];
  }
}

export async function getSiteSetting<T = Json>(key: string): Promise<T | null> {
  try {
    const sql = getSql();
    const rows = await sql`
      select value
      from site_settings
      where key = ${key}
      limit 1
    `;
    const value = rows[0]?.value;
    return (value as T) ?? null;
  } catch {
    return null;
  }
}

export async function writeAuditLog(input: {
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  diff?: Json | null;
}) {
  const sql = getSql();
  const diffJson = input.diff == null ? null : JSON.stringify(input.diff);
  await sql`
    insert into audit_logs (actor_id, action, entity, entity_id, diff)
    values (
      ${input.actorId ?? null},
      ${input.action},
      ${input.entity},
      ${input.entityId ?? null},
      ${diffJson}::jsonb
    )
  `;
}

export function normalizeRedirectPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return "/";
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : withSlash;
}
