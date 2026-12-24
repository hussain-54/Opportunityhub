import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/use-auth";
import { pageTitle } from "@/lib/brand";
import { fetchAdminBasePath } from "@/lib/admin-base-fn";
import { publicAdminHref } from "@/lib/admin-href";
import { authPrecheck } from "@/lib/auth-precheck";
import { authClient } from "@/lib/auth-client";
import { assertAdminLoginAllowed } from "@/lib/auth-actions";
import { recordAuthAudit } from "@/lib/auth-audit-fns";

async function auditLogin(input: {
  action: "auth.login_failure" | "auth.login_denied_role" | "auth.login_success";
  actorId?: string | null;
  entityId?: string | null;
  reason?: string | null;
}) {
  try {
    await recordAuthAudit({ data: input });
  } catch {
    // Login must not fail or leak server configuration if audit write is unavailable.
  }
}

export const Route = createFileRoute("/internal-admin/login")({
  loader: async () => ({ adminBase: await fetchAdminBasePath() }),
  head: () => ({
    meta: [
      { title: pageTitle("Admin sign in") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { adminBase } = Route.useLoaderData() as { adminBase: string };
  const { session, isConsole, loading, refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session && isConsole) {
      window.location.assign(publicAdminHref(adminBase));
    }
  }, [loading, session, isConsole, adminBase]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await authPrecheck(email, "login");
      const { data, error } = await authClient.signIn.email({ email, password });
      if (error) {
        await auditLogin({
          action: "auth.login_failure",
          reason: "invalid_credentials",
        });
        throw new Error("Invalid email or password.");
      }

      // Better Auth: 2FA enrolled → temporary challenge cookie, no full session yet.
      if (
        data &&
        typeof data === "object" &&
        ("twoFactorRedirect" in data || "twoFactorMethods" in data)
      ) {
        toast.success("Enter your authenticator code.");
        window.location.assign(publicAdminHref(adminBase, "mfa"));
        return;
      }

      const gate = await assertAdminLoginAllowed();
      if (!gate.ok) {
        await auditLogin({
          action: "auth.login_denied_role",
        });
        throw new Error("Invalid email or password.");
      }

      await auditLogin({
        actorId: gate.userId,
        action: "auth.login_success",
        entityId: gate.userId,
      });
      await refresh();
      toast.success("Welcome back.");
      if (gate.mustChangePassword) {
        window.location.assign(publicAdminHref(adminBase, "change-password"));
        return;
      }
      if (gate.previewPasswordOnly) {
        window.location.assign(publicAdminHref(adminBase));
        return;
      }
      if (!gate.twoFactorEnabled || !gate.mfaVerified) {
        window.location.assign(publicAdminHref(adminBase, "mfa"));
        return;
      }
      window.location.assign(publicAdminHref(adminBase));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Authentication failed.";
      toast.error(
        /DATABASE_URL is required|Database access is server-only/i.test(message)
          ? "Authentication failed."
          : message,
      );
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
          Super Admin can sign in with email and password. Other staff roles still use MFA. Public
          accounts use the account sign-in page.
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
            Sign in
          </button>
        </form>
        <p className="mt-6 text-sm text-ink-muted">
          <a href={publicAdminHref(adminBase, "forgot-password")} className="text-bridge underline">
            Forgot password
          </a>
        </p>
      </section>
    </SiteLayout>
  );
}
