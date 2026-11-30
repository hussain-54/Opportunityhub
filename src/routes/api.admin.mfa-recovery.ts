import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod/v3";
import { createSupabaseFetch, getSupabaseEnv } from "@/integrations/supabase/fetch";
import type { Database } from "@/integrations/supabase/types";
import { isAdminRole } from "@/lib/roles";

const BodySchema = z
  .object({
    hashes: z.array(z.string().regex(/^[a-f0-9]{64}$/i)).length(10),
  })
  .strict();

export const Route = createFileRoute("/api/admin/mfa-recovery")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { url, anonKey } = getSupabaseEnv();
        if (!url || !anonKey) {
          return Response.json({ error: "Misconfigured" }, { status: 500 });
        }

        const header = request.headers.get("authorization") || "";
        const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
        if (!token) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const supabase = createClient<Database>(url, anonKey, {
          global: {
            fetch: createSupabaseFetch(anonKey),
            headers: { Authorization: `Bearer ${token}` },
          },
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const { data: userData } = await supabase.auth.getUser(token);
        if (!userData.user) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", userData.user.id)
          .maybeSingle();
        if (!isAdminRole(profile?.role)) {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }

        const json = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(json);
        if (!parsed.success) {
          return Response.json({ error: "Invalid payload" }, { status: 400 });
        }

        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!serviceKey) {
          return Response.json({ error: "Server cannot store codes" }, { status: 503 });
        }

        const admin = createClient(url, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });

        await admin.from("mfa_recovery_codes").delete().eq("user_id", userData.user.id);
        const rows = parsed.data.hashes.map((code_hash) => ({
          user_id: userData.user!.id,
          code_hash,
        }));
        const { error } = await admin.from("mfa_recovery_codes").insert(rows);
        if (error) {
          return Response.json({ error: error.message }, { status: 500 });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
