import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { confirmNewsletter } from "@/lib/public-actions";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/subscribe/confirm")({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
  }),
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ deps }) => {
    if (!deps.token) return { ok: false as const };
    return confirmNewsletter({ data: { token: deps.token } });
  },
  head: () => ({
    meta: [{ title: pageTitle("Confirm subscription") }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: ConfirmPage,
});

function ConfirmPage() {
  const result = Route.useLoaderData() as { ok: boolean };
  return (
    <SiteLayout>
      <section className="container-prose max-w-lg py-20">
        <h1 className="font-display text-4xl font-bold text-navy">
          {result.ok ? "Subscription confirmed" : "Confirmation link is invalid"}
        </h1>
        <p className="mt-4 text-ink-muted">
          {result.ok
            ? "You are on the FutureBridge briefing list. You can unsubscribe at any time."
            : "Request a new confirmation email from the subscribe page."}
        </p>
      </section>
    </SiteLayout>
  );
}
