import { createFileRoute } from "@tanstack/react-router";
import { getSupabaseEnv } from "@/integrations/supabase/fetch";
import { tryGetAdminBasePath } from "@/lib/admin-path";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const { url, anonKey } = getSupabaseEnv();
        return Response.json(
          {
            ok: true,
            boot: {
              adminBasePath: Boolean(tryGetAdminBasePath()),
              supabaseUrl: Boolean(url),
              supabaseAnonKey: Boolean(anonKey),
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
