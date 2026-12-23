import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle } from "@/lib/brand";
import { authPrecheck } from "@/lib/auth-precheck";
import { authClient } from "@/lib/auth-client";
import { assertBloggerLoginAllowed } from "@/lib/auth-actions";
import { useAuth } from "@/lib/use-auth";
import { isBloggerRole } from "@/lib/roles";

export const Route = createFileRoute("/blogger/login")({
  head: () => ({
    meta: [
      { title: pageTitle("Blogger sign in") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: BloggerLoginPage,
});

function BloggerLoginPage() {
  const { session, role, loading, refresh } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session && isBloggerRole(role)) window.location.assign("/blogger");
  }, [loading, session, role]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await authPrecheck(email, "login");
      const { data, error } = await authClient.signIn.email({ email, password });
      if (error) throw new Error("Invalid email or password.");
      if (data && typeof data === "object" && ("twoFactorRedirect" in data || "twoFactorMethods" in data)) {
        window.location.assign("/blogger/mfa");
        return;
      }
      const gate = await assertBloggerLoginAllowed();
      if (!gate.ok) throw new Error("Invalid email or password.");
      await refresh();
      if (gate.mustChangePassword) {
        window.location.assign("/blogger/change-password");
        return;
      }
      if (!gate.twoFactorEnabled || !gate.mfaVerified) {
        window.location.assign("/blogger/mfa");
        return;
      }
      window.location.assign("/blogger");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <span className="eyebrow text-bridge">Blogger access</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Blogger sign in</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Independent publishing desk. Super Admin accounts use the admin console.
        </p>
        <form onSubmit={onSubmit} className="mt-8 space-y-5 border border-rule bg-white p-6">
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
          />
          <input
            type="password"
            required
            minLength={12}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full bg-navy px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
          >
            Sign in
          </button>
        </form>
      </section>
    </SiteLayout>
  );
}
