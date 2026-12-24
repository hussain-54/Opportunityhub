import { createServerFn } from "@tanstack/react-start";
import { listActiveAds, type AdPlacement } from "@/lib/ops";
import { getSql } from "@/lib/db";

export const listPublicAds = createServerFn({ method: "GET" })
  .validator((data: { placement: AdPlacement }) => data)
  .handler(async ({ data }) => {
    const rows = await listActiveAds(data.placement);
    return rows.map((row) => ({
      id: String(row.id),
      title: row.title == null ? null : String(row.title),
      image_url: row.image_url == null ? null : String(row.image_url),
      target_url: row.target_url == null ? null : String(row.target_url),
      html: row.html == null ? null : String(row.html),
    }));
  });

export const trackAdClick = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    try {
      const sql = getSql();
      await sql`update ad_slots set clicks = clicks + 1 where id = ${data.id}::uuid`;
    } catch {
      /* ignore */
    }
    return { ok: true as const };
  });
