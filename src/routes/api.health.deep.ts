import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseFetch, getSupabaseEnv } from "@/integrations/supabase/fetch";
import { getRedis } from "@/lib/redis";
import { timingSafeEqualString } from "@/lib/timing-safe";

function authorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET || "";
  const previous = process.env.CRON_SECRET_PREVIOUS || "";
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token || !expected) return false;
  if (timingSafeEqualString(token, expected)) return true;
  if (previous && timingSafeEqualString(token, previous)) return true;
  return false;
}

export const Route = createFileRoute("/api/health/deep")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!authorized(request)) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const checks: Record<string, string> = {};
        try {
          const { url, anonKey } = getSupabaseEnv();
          if (!url || !anonKey) throw new Error("missing supabase");
          const sb = createClient(url, anonKey, {
            global: { fetch: createSupabaseFetch(anonKey) },
            auth: { persistSession: false, autoRefreshToken: false },
          });
          const t0 = Date.now();
          const { error } = await sb.from("categories").select("slug").limit(1);
          if (error) throw error;
          checks.database_ms = String(Date.now() - t0);
        } catch {
          checks.database = "fail";
        }
        try {
          const redis = getRedis();
          if (!redis) {
            checks.redis = "unconfigured";
          } else {
            const t0 = Date.now();
            await redis.ping();
            checks.redis_ms = String(Date.now() - t0);
          }
        } catch {
          checks.redis = "fail";
        }
        const ok = checks.database !== "fail";
        return Response.json({ ok, checks }, { status: ok ? 200 : 503 });
      },
    },
  },
});
