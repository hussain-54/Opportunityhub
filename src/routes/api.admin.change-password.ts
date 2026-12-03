import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod/v3";
import { createSupabaseFetch, getSupabaseEnv } from "@/integrations/supabase/fetch";
import type { Database } from "@/integrations/supabase/types";
import { isAdminRole } from "@/lib/roles";
import { mustChangePasswordFromUser } from "@/lib/must-change-password";
import { isPasswordPwned, validatePasswordShape } from "@/lib/password";

const BodySchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string().min(12).max(256),
    confirmPassword: z.string().min(12).max(256),
  })
  .strict();

/**
 * POST /api/admin/change-password
 * Forced first-login password change only.
 * Clears app_metadata.must_change_password server-side with service role after
 * verifying the current password. Never logs password values.
 */
export const Route = createFileRoute("/api/admin/change-password")({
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

        const userClient = createClient<Database>(url, anonKey, {
          global: {
            fetch: createSupabaseFetch(anonKey),
            headers: { Authorization: `Bearer ${token}` },
          },
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const { data: userData } = await userClient.auth.getUser(token);
        const user = userData.user;
        if (!user?.id || !user.email) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { data: profile } = await userClient
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();
        if (!isAdminRole(profile?.role)) {
          return Response.json({ error: "Forbidden" }, { status: 403 });
        }

        if (!mustChangePasswordFromUser(user)) {
          return Response.json(
            { error: "password_change_not_required", code: "password_change_not_required" },
            { status: 409 },
          );
        }

        const json = await request.json().catch(() => null);
        const parsed = BodySchema.safeParse(json);
        if (!parsed.success) {
          return Response.json({ error: "Invalid payload" }, { status: 400 });
        }

        const { currentPassword, newPassword, confirmPassword } = parsed.data;
        if (newPassword !== confirmPassword) {
          return Response.json({ error: "Passwords do not match." }, { status: 400 });
        }
        if (newPassword === currentPassword) {
          return Response.json(
            { error: "New password must be different from the temporary password." },
            { status: 400 },
          );
        }

        const shape = validatePasswordShape(newPassword);
        if (!shape.ok) {
          return Response.json({ error: shape.error }, { status: 400 });
        }

        try {
          if (await isPasswordPwned(newPassword)) {
            return Response.json(
              { error: "That password appears in a known breach list. Choose another." },
              { status: 400 },
            );
          }
        } catch {
          return Response.json(
            { error: "Could not verify password against breach list. Try again." },
            { status: 503 },
          );
        }

        // Re-verify current password with a throwaway anon client (no session persist).
        const verifyClient = createClient(url, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { error: verifyErr } = await verifyClient.auth.signInWithPassword({
          email: user.email,
          password: currentPassword,
        });
        await verifyClient.auth.signOut().catch(() => undefined);
        if (verifyErr) {
          return Response.json({ error: "Current password is incorrect." }, { status: 400 });
        }

        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!serviceKey) {
          return Response.json({ error: "Server cannot update password." }, { status: 503 });
        }

        const admin = createClient(url, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });

        const prevMeta =
          user.app_metadata && typeof user.app_metadata === "object" ? user.app_metadata : {};
        const nextMeta = { ...prevMeta, must_change_password: false };

        const { error: updateErr } = await admin.auth.admin.updateUserById(user.id, {
          password: newPassword,
          app_metadata: nextMeta,
        });
        if (updateErr) {
          return Response.json({ error: "Password update failed." }, { status: 500 });
        }

        await admin.from("audit_logs").insert({
          actor_id: user.id,
          action: "auth.password_changed_forced",
          entity: "auth",
          entity_id: user.id,
          diff: { must_change_password: false },
        });

        return Response.json({ ok: true });
      },
    },
  },
});
