import { getSql } from "@/lib/db";

export async function trackEvent(input: {
  type: string;
  entity?: string;
  entityId?: string | null;
  query?: string | null;
  meta?: Record<string, unknown> | null;
}) {
  try {
    const sql = getSql();
    const metaJson = input.meta == null ? null : JSON.stringify(input.meta);
    await sql`
      insert into events (type, entity, entity_id, query, meta)
      values (
        ${input.type},
        ${input.entity ?? null},
        ${input.entityId ?? null},
        ${input.query ?? null},
        ${metaJson}::jsonb
      )
    `;
  } catch {
    // analytics must never break UX
  }
}
