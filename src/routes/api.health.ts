import { createFileRoute } from "@tanstack/react-router";
import { getSupabaseEnv } from "@/integrations/supabase/fetch";
import { tryGetAdminBasePath } from "@/lib/admin-path";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const { url, anonKey } = getSupabaseEnv();
        const adminBasePath = Boolean(tryGetAdminBasePath());
        const supabaseUrl = Boolean(url);
        const supabaseAnonKey = Boolean(anonKey);

        const warnings: string[] = [];
        if (!adminBasePath) warnings.push("missing_or_invalid_ADMIN_BASE_PATH");
        if (!supabaseUrl || !supabaseAnonKey) warnings.push("missing_supabase_public_env");

        // Public site can boot without ADMIN_BASE_PATH (admin console disabled).
        // Missing Supabase public env is a degraded public site — still 200 with ok:false
        // so operators get a clear diagnostic without cascading SSR crashes.
        const ok = supabaseUrl && supabaseAnonKey;

        return Response.json(
          {
            ok,
            warnings,
            boot: {
              adminBasePath,
              supabaseUrl,
              supabaseAnonKey,
              nodeEnv: process.env.NODE_ENV ?? null,
              vercel: process.env.VERCEL === "1",
              vercelEnv: process.env.VERCEL_ENV ?? null,
              hasVercelUrl: Boolean(process.env.VERCEL_URL),
            },
          },
          { status: 200 },
        );
      },
    },
  },
});
