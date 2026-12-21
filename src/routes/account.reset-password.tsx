import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle } from "@/lib/brand";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/account/reset-password")({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
    error: typeof search.error === "string" ? search.error : "",
  }),
  head: () => ({
    meta: [
      { title: pageTitle("Set new password") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AccountResetPasswordPage,
});

function AccountResetPasswordPage() {
  const { token, error } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      toast.error("This reset link is missing or expired.");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const { error: resetError } = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (resetError) throw new Error(resetError.message || "Password reset failed.");
      toast.success("Password updated. You can sign in now.");
      window.location.assign("/account/login");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <span className="eyebrow text-bridge">Your account</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Set a new password</h1>
        {error || !token ? (
          <p className="mt-8 border border-rule bg-white p-6 text-sm text-ink-muted">
            This reset link is missing or expired. Request a new one from Forgot password.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 space-y-5 border border-rule bg-white p-6">
            <div>
              <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
                New password
              </label>
              <input
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
              />
            </div>
            <div>
              <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
                Confirm password
              </label>
              <input
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full border border-rule px-3 py-3 text-sm outline-none focus:border-navy"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-navy px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
            >
              {busy ? "Updating…" : "Update password"}
            </button>
          </form>
        )}
        <p className="mt-6 text-sm text-ink-muted">
          <Link to="/account/login" className="underline">
            Back to sign in
          </Link>
        </p>
      </section>
    </SiteLayout>
  );
}
