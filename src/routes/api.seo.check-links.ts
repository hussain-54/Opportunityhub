import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createSupabaseFetch, getSupabaseEnv } from "@/integrations/supabase/fetch";
import { requireAdminFromRequest } from "@/lib/require-admin-request";

type CheckResult = {
  id: string;
  slug: string;
  title: string;
  url: string;
  ok: boolean;
  status: number | null;
  error?: string;
};

async function headOrGet(url: string): Promise<{ ok: boolean; status: number | null; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "FutureBridgeLinkChecker/1.0" },
    });
    if (res.status === 405 || res.status === 501) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": "FutureBridgeLinkChecker/1.0" },
      });
    }
    return { ok: res.ok, status: res.status };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Request failed";
    return { ok: false, status: null, error: message };
  } finally {
    clearTimeout(timer);
  }
}

export const Route = createFileRoute("/api/seo/check-links")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await requireAdminFromRequest(request, { action: "admin.access" });
        if (auth instanceof Response) return auth;

        const { url, anonKey } = getSupabaseEnv();
        if (!url || !anonKey) {
          return Response.json({ error: "Supabase not configured" }, { status: 500 });
        }

        const supabase = createClient<Database>(url, anonKey, {
          global: { fetch: createSupabaseFetch(anonKey) },
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const { data, error } = await supabase
          .from("opportunities")
          .select("id, slug, title, official_url")
          .eq("published", true)
          .order("updated_at", { ascending: false })
          .limit(40);

        if (error) {
          return Response.json({ error: error.message }, { status: 500 });
        }

        const results: CheckResult[] = [];
        for (const row of data ?? []) {
          const link = (row.official_url || "").trim();
          if (!link) {
            results.push({
              id: row.id,
              slug: row.slug,
              title: row.title,
              url: "",
              ok: false,
              status: null,
              error: "Missing official_url",
            });
            continue;
          }
          if (!/^https?:\/\//i.test(link)) {
            results.push({
              id: row.id,
              slug: row.slug,
              title: row.title,
              url: link,
              ok: false,
              status: null,
              error: "URL must start with http(s)",
            });
            continue;
          }
          const check = await headOrGet(link);
          results.push({
            id: row.id,
            slug: row.slug,
            title: row.title,
            url: link,
            ok: check.ok,
            status: check.status,
            error: check.error,
          });
        }

        const broken = results.filter((r) => !r.ok);
        return Response.json({
          checked: results.length,
          broken: broken.length,
          results,
        });
      },
    },
  },
});
