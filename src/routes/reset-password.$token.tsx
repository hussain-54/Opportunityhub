import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/reset-password/$token")({
  validateSearch: (search: Record<string, unknown>) => ({
    callbackURL: typeof search.callbackURL === "string" ? search.callbackURL : "",
  }),
  head: () => ({
    meta: [
      { title: pageTitle("Reset password") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ResetPasswordTokenPage,
});

function ResetPasswordTokenPage() {
  const { token } = Route.useParams();
  const { callbackURL } = Route.useSearch();

  useEffect(() => {
    const params = new URLSearchParams();
    if (callbackURL) params.set("callbackURL", callbackURL);
    const qs = params.toString();
    window.location.replace(
      `/api/auth/reset-password/${encodeURIComponent(token)}${qs ? `?${qs}` : ""}`,
    );
  }, [token, callbackURL]);

  return (
    <SiteLayout>
      <section className="container-prose max-w-md py-20">
        <span className="eyebrow text-bridge">Account</span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-navy">Reset password</h1>
        <p className="mt-4 text-sm text-ink-muted">Checking this reset link…</p>
      </section>
    </SiteLayout>
  );
}
