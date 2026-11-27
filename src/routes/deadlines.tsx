import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/deadlines")({
  head: () => ({
    meta: [
      { title: pageTitle("Deadlines") },
      {
        name: "description",
        content: "Track closing-soon opportunities and upcoming application deadlines on FutureBridge.",
      },
      { property: "og:title", content: "Deadlines — FutureBridge" },
      { property: "og:url", content: absoluteUrl("/deadlines") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/deadlines") }],
  }),
  component: DeadlinesPage,
});

function DeadlinesPage() {
  return (
    <SiteLayout>
      <section className="container-prose py-20">
        <p className="eyebrow text-bridge">Calendar</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">
          Deadlines
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted">
          Closing-soon listings and a full deadline calendar arrive in the next product phase. For now,
          browse opportunities sorted by urgency.
        </p>
        <Link
          to="/opportunities"
          className="mt-8 inline-flex rounded-xl bg-bridge px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy"
        >
          Browse opportunities
        </Link>
      </section>
    </SiteLayout>
  );
}
