import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createSupabaseFetch, getSupabaseEnv } from "@/integrations/supabase/fetch";
import { requireAdminFromRequest } from "@/lib/require-admin-request";
import { sendResendEmail } from "@/lib/resend";
import { normalizeSiteSettings } from "@/lib/site-settings";

export const Route = createFileRoute("/api/newsletters/test-send")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await requireAdminFromRequest(request, { action: "settings.write" });
        if (auth instanceof Response) return auth;

        let body: { to?: string; subject?: string; html?: string };
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const to = (body.to || "").trim().toLowerCase();
        const subject = (body.subject || "").trim();
        const html = body.html || "";
        if (!to || !subject) {
          return Response.json({ error: "to and subject are required" }, { status: 400 });
        }

        const { url, anonKey } = getSupabaseEnv();
        let from: string | undefined;
        if (url && anonKey) {
          const supabase = createClient<Database>(url, anonKey, {
            global: { fetch: createSupabaseFetch(anonKey) },
            auth: { persistSession: false, autoRefreshToken: false },
          });
          const { data } = await supabase.from("site_settings").select("value").eq("key", "site").maybeSingle();
          from = normalizeSiteSettings(data?.value).newsletter_from || undefined;
        }

        const result = await sendResendEmail({
          to,
          subject: `[Test] ${subject}`,
          html: html || "<p>Empty newsletter body.</p>",
          from,
        });

        if (result.error) {
          return Response.json({ error: result.error }, { status: 502 });
        }
        return Response.json({ ok: true, id: result.id });
      },
    },
  },
});
