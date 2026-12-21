import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { useAuth } from "@/lib/use-auth";
import { pageTitle } from "@/lib/brand";
import { authPrecheck } from "@/lib/auth-precheck";
import { authClient } from "@/lib/auth-client";
import { assertAccountLoginAllowed } from "@/lib/auth-actions";

export const Route = createFileRoute("/account/login")({
  head: () => ({
    meta: [
      { title: pageTitle("Sign in") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AccountLoginPage,
});

function AccountLoginPage() {
  const navigate = useNavigate();
  const { session, loading, refresh } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/saved" });
  }, [loading, session, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await authPrecheck(email, mode === "signup" ? "signup" : "login");
      if (mode === "signup") {
        const { error } = await authClient.signUp.email({
          email,
          password,
          name: email.split("@")[0] || "User",
        });
        if (error) throw new Error(error.message || "Sign up failed");
        toast.success("Account created. You can sign in now.");
        setMode("signin");
      } else {
        const { error } = await authClient.signIn.email({ email, password });
        if (error) throw new Error(error.message || "Invalid email or password.");
        const gate = await assertAccountLoginAllowed();
        if (!gate.ok) {
          throw new Error(
            gate.reason === "staff_must_use_admin"
              ? "Staff accounts must sign in through the admin console."
              : "Invalid email or password.",
          );
        }
        await refresh();
        toast.success("Welcome back.");
        navigate({ to: "/saved" });
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <span className="eyebrow text-bridge">Your account</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">
          {mode === "signin" ? "Sign in" : "Create account"}
        </h1>
        <p className="mt-3 text-sm text-ink-muted">
          Save opportunities and manage your bookmarks. Staff use a separate private console.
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
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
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
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
        <p className="mt-6 text-sm text-ink-muted">
          {mode === "signin" ? (
            <>
              No account?{" "}
              <button type="button" className="text-bridge underline" onClick={() => setMode("signup")}>
                Create one
              </button>
            </>
          ) : (
            <>
              Already registered?{" "}
              <button type="button" className="text-bridge underline" onClick={() => setMode("signin")}>
                Sign in
              </button>
            </>
          )}
        </p>
        <p className="mt-4 text-sm text-ink-muted">
          <Link to="/account/forgot-password" className="text-bridge underline">
            Forgot password
          </Link>
        </p>
        <p className="mt-4 text-xs text-ink-muted">
          <Link to="/" className="underline">
            Back to home
          </Link>
        </p>
      </section>
    </SiteLayout>
  );
}
