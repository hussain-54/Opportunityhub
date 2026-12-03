import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { isAdminRole } from "@/lib/roles";
import { pageTitle } from "@/lib/brand";
import { fetchAdminBasePath } from "@/lib/admin-base-fn";
import { publicAdminHref } from "@/lib/admin-href";
import { ADMIN_BASE_META_NAME } from "@/lib/admin-path";
import { writeAuditLog } from "@/lib/ops";
import { authPrecheck } from "@/lib/auth-precheck";
import { mustChangePasswordFromUser } from "@/lib/must-change-password";

export const Route = createFileRoute("/internal-admin/login")({
  loader: async () => ({ adminBase: await fetchAdminBasePath() }),
  head: ({ loaderData }) => ({
    meta: [
      { title: pageTitle("Admin sign in") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
      ...(loaderData?.adminBase
        ? [{ name: ADMIN_BASE_META_NAME, content: loaderData.adminBase }]
        : []),
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { adminBase } = Route.useLoaderData() as { adminBase: string };
  const { session, isAdmin, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session && isAdmin) {
      window.location.assign(publicAdminHref(adminBase));
    }
  }, [loading, session, isAdmin, adminBase]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await authPrecheck(email, "login");
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        await writeAuditLog({
          action: "auth.login_failure",
          entity: "auth",
          diff: { reason: "invalid_credentials" },
        });
        // Identical generic message (no user enumeration)
        throw new Error("Invalid email or password.");
      }
      const userId = data.user?.id;
      if (userId) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .maybeSingle();
        if (!isAdminRole(profile?.role)) {
          await supabase.auth.signOut();
          await writeAuditLog({
            actorId: userId,
            action: "auth.login_denied_role",
            entity: "auth",
            entityId: userId,
          });
          throw new Error("Invalid email or password.");
        }
      }
      await writeAuditLog({
        actorId: userId ?? null,
        action: "auth.login_success",
        entity: "auth",
        entityId: userId ?? null,
      });
      toast.success("Welcome back.");
      if (mustChangePasswordFromUser(data.user)) {
        window.location.assign(publicAdminHref(adminBase, "change-password"));
        return;
      }
      window.location.assign(publicAdminHref(adminBase));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Authentication failed.";
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <span className="eyebrow text-bridge">Staff access</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Admin sign in</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Password and MFA-protected console. Public accounts use the account sign-in page.
        </p>
        <form onSubmit={onSubmit} className="mt-8 space-y-5 border border-rule bg-white p-6">
          <div>
            <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
              Email
            </label>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
            />
          </div>
          <div>
            <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
              Password
            </label>
            <input
              type="password"
              required
              minLength={12}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-navy px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-bridge disabled:opacity-60"
          >
            {busy ? "Working…" : "Sign in"}
          </button>
        </form>
      </section>
    </SiteLayout>
  );
}
