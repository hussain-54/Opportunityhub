import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle } from "@/lib/brand";
import { fetchAdminBasePath } from "@/lib/admin-base-fn";
import { publicAdminHref } from "@/lib/admin-href";
import { authPrecheck } from "@/lib/auth-precheck";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/internal-admin/forgot-password")({
  loader: async () => ({ adminBase: await fetchAdminBasePath() }),
  head: () => ({
    meta: [
      { title: pageTitle("Reset admin password") },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: AdminForgotPasswordPage,
});

function AdminForgotPasswordPage() {
  const { adminBase } = Route.useLoaderData() as { adminBase: string };
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await authPrecheck(email, "reset");
      const redirectTo = `${window.location.origin}${publicAdminHref(adminBase, "reset-password")}`;
      const { error } = await authClient.requestPasswordReset({
        email,
        redirectTo,
      });
      if (error) throw new Error(error.message || "Could not start password reset.");
      setSent(true);
      toast.success("If that staff email exists, a reset link was sent.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not start password reset.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <span className="eyebrow text-bridge">Staff access</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Forgot password</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Recovery email does not replace authenticator MFA. After you set a new password, sign in
          and enter your 6-digit authenticator code.
        </p>
        {sent ? (
          <p className="mt-8 border border-rule bg-white p-6 text-sm text-ink-muted">
            If that staff email exists, check the inbox for a reset link. Then return to admin sign
            in.
          </p>
        ) : (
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
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-navy px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
            >
              {busy ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <p className="mt-6 text-sm text-ink-muted">
          <a href={publicAdminHref(adminBase, "login")} className="underline">
            Back to admin sign in
          </a>
        </p>
      </section>
    </SiteLayout>
  );
}
