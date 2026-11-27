import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Newsletter } from "@/components/site/Newsletter";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/subscribe")({
  head: () => ({
    meta: [
      { title: pageTitle("Subscribe") },
      {
        name: "description",
        content: "Get the FutureBridge weekly briefing of verified scholarships, fellowships, and global programs.",
      },
      { property: "og:title", content: "Subscribe — FutureBridge" },
      { property: "og:url", content: absoluteUrl("/subscribe") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/subscribe") }],
  }),
  component: SubscribePage,
});

function SubscribePage() {
  return (
    <SiteLayout>
      <section className="container-prose py-20">
        <p className="eyebrow text-bridge">Newsletter</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">
          Weekly briefing
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted">
          One clear email with verified opportunities, closing deadlines, and application tips — no spam,
          unsubscribe anytime.
        </p>
        <div className="mt-10 max-w-xl rounded-2xl border border-rule bg-surface p-6 shadow-sm">
          <Newsletter />
        </div>
      </section>
    </SiteLayout>
  );
}
