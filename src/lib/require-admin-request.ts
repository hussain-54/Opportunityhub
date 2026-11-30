import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { createSupabaseFetch, getSupabaseEnv } from "@/integrations/supabase/fetch";
import { can, type Action, type Resource } from "@/lib/permissions";
import { isAdminRole, isStaffRole } from "@/lib/roles";

export type AdminAuthOk = {
  userId: string;
  role: string;
  aal: "aal1" | "aal2" | string;
};

/** Read AAL from an already-verified access token payload (getUser already validated it). */
export function aalFromAccessToken(token: string): "aal1" | "aal2" {
  try {
    const segment = token.split(".")[1];
    if (!segment) return "aal1";
    const json = Buffer.from(segment, "base64url").toString("utf8");
    const payload = JSON.parse(json) as {
      aal?: string;
      amr?: Array<string | { method?: string }>;
    };
    if (payload.aal === "aal2") return "aal2";
    if (Array.isArray(payload.amr)) {
      const hasMfa = payload.amr.some((entry) => {
        if (typeof entry === "string") return entry === "mfa" || entry === "totp";
        return entry?.method === "mfa" || entry?.method === "totp";
      });
      if (hasMfa) return "aal2";
    }
  } catch {
    /* fall through */
  }
  return "aal1";
}

/**
 * Validate Bearer access token for an administrative API call.
 * Deny-by-default: requires staff/admin role, MFA (aal2) for privileged actions,
 * and an explicit permission via `can()` when `action` is provided.
 */
export async function requireAdminFromRequest(
  request: Request,
  opts?: { action?: Action; resource?: Resource; allowStaff?: boolean },
): Promise<AdminAuthOk | Response> {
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

  const role = profile?.role ?? null;
  const allowStaff = opts?.allowStaff === true;
  if (allowStaff ? !isStaffRole(role) : !isAdminRole(role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const aal = aalFromAccessToken(token);
  const action = opts?.action ?? "admin.access";
  const resource = opts?.resource ?? "*";
  if (!can({ id: userData.user.id, role, aal }, action, resource)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  return { userId: userData.user.id, role: role as string, aal };
}
