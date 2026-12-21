import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/verify-email")({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
    callbackURL: typeof search.callbackURL === "string" ? search.callbackURL : "",
    error: typeof search.error === "string" ? search.error : "",
  }),
  head: () => ({
    meta: [
      { title: pageTitle("Verify email") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { token, callbackURL, error } = Route.useSearch();
  const [status, setStatus] = useState<"working" | "ok" | "fail">(
    error || !token ? "fail" : "working",
  );

  useEffect(() => {
    if (!token || error) return;
    const params = new URLSearchParams({ token });
    if (callbackURL) params.set("callbackURL", callbackURL);
    window.location.replace(`/api/auth/verify-email?${params.toString()}`);
  }, [token, callbackURL, error]);

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <span className="eyebrow text-bridge">Account</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Verify email</h1>
        <p className="mt-4 text-sm text-ink-muted">
          {status === "working"
            ? "Confirming this email address…"
            : "This verification link is missing or expired. Request a new email from sign-in recovery if needed."}
        </p>
        <p className="mt-4 text-sm text-ink-muted">
          Email verification does not grant admin access. Staff still complete authenticator MFA.
        </p>
      </section>
    </SiteLayout>
  );
}
