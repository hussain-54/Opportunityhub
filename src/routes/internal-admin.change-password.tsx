import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { pageTitle } from "@/lib/brand";
import { fetchAdminBasePath } from "@/lib/admin-base-fn";
import { publicAdminHref } from "@/lib/admin-href";
import { mustChangePasswordFromUser } from "@/lib/must-change-password";

export const Route = createFileRoute("/internal-admin/change-password")({
  loader: async () => ({ adminBase: await fetchAdminBasePath() }),
  head: () => ({
    meta: [
      { title: pageTitle("Change password") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: AdminChangePasswordPage,
});

function AdminChangePasswordPage() {
  const { adminBase } = Route.useLoaderData() as { adminBase: string };
  const { session, isAdmin, loading, user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const forced = mustChangePasswordFromUser(user);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      window.location.assign(publicAdminHref(adminBase, "login"));
      return;
    }
    if (isAdmin && !forced) {
      window.location.assign(publicAdminHref(adminBase));
    }
  }, [loading, session, isAdmin, forced, adminBase]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Session expired. Sign in again.");

      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error || "Password change failed.");
      }

      // Refresh session so app_metadata.must_change_password clears client-side
      await supabase.auth.refreshSession();
      toast.success("Password updated. Continue to MFA if prompted.");
      window.location.assign(publicAdminHref(adminBase));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Password change failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <span className="eyebrow text-bridge">Security</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Change password</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Your temporary password must be replaced before accessing the admin console.
        </p>
        <form onSubmit={onSubmit} className="mt-8 space-y-5 border border-rule bg-white p-6">
          <div>
            <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
              Current password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              minLength={12}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
            />
          </div>
          <div>
            <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
              New password
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              minLength={12}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
            />
          </div>
          <div>
            <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
              Confirm new password
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              minLength={12}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-navy px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-bridge disabled:opacity-60"
          >
            {busy ? "Updating…" : "Update password"}
          </button>
        </form>
      </section>
    </SiteLayout>
  );
}
