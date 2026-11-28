import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createSupabaseFetch, getSupabaseEnv } from "@/integrations/supabase/fetch";
import { isAdminRole } from "@/lib/roles";

/** Validate Bearer access token belongs to an admin/super_admin. */
export async function requireAdminFromRequest(request: Request): Promise<{ userId: string } | Response> {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { url, anonKey } = getSupabaseEnv();
  if (!url || !anonKey) {
    return Response.json({ error: "Supabase not configured" }, { status: 500 });
  }

  const supabase = createClient<Database>(url, anonKey, {
    global: {
      fetch: createSupabaseFetch(anonKey),
      headers: { Authorization: `Bearer ${token}` },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  if (userErr || !userData.user) {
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

  return { userId: userData.user.id };
}
