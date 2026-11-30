import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getSupabaseEnv, createSupabaseFetch } from "@/integrations/supabase/fetch";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async () => {
        const base = getSiteUrl();
        let extra = "";
        try {
          const { url, anonKey } = getSupabaseEnv();
          if (url && anonKey) {
            const supabase = createClient<Database>(url, anonKey, {
              global: { fetch: createSupabaseFetch(anonKey) },
              auth: { persistSession: false, autoRefreshToken: false },
            });
            const { data } = await supabase.from("site_settings").select("value").eq("key", "site").maybeSingle();
            const value = data?.value as { robots_extra?: string; maintenance_mode?: boolean } | null;
            if (value?.maintenance_mode) {
              return new Response(`User-agent: *\nDisallow: /\n`, {
                headers: { "Content-Type": "text/plain; charset=utf-8" },
              });
            }
            if (value?.robots_extra) extra = `\n${value.robots_extra.trim()}\n`;
          }
        } catch {
          // fall through with defaults
        }

        const body = [
          "User-agent: *",
          "Allow: /",
          "Disallow: /admin",
          "Disallow: /internal-admin",
          "Disallow: /auth",
          "Disallow: /api/",
          "Disallow: /account",
          `Sitemap: ${base}/sitemap.xml`,
          `# RSS: ${base}/feed.xml`,
          extra,
        ]
          .filter(Boolean)
          .join("\n");

        return new Response(body, {
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
