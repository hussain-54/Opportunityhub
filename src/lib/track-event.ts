import { supabase } from "@/integrations/supabase/client";

export async function trackEvent(input: {
  type: string;
  entity?: string;
  entityId?: string | null;
  query?: string | null;
  meta?: Record<string, unknown> | null;
}) {
  try {
    await supabase.from("events").insert({
      type: input.type,
      entity: input.entity ?? null,
      entity_id: input.entityId ?? null,
      query: input.query ?? null,
      meta: (input.meta as never) ?? null,
    });
  } catch {
    // analytics must never break UX
  }
}
