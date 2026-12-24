import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { DeadlineChip } from "@/components/site/DeadlineChip";
import { listOpportunities } from "@/lib/content";
import type { Opportunity } from "@/data/opportunities";
import { daysUntil, formatDate } from "@/lib/format";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/deadlines")({
  loader: async () => {
    const opportunities = await listOpportunities({ limit: 120, sort: "deadline", status: "all" });
    return { opportunities };
  },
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

function bucketize(ops: Opportunity[]) {
  const week: Opportunity[] = [];
  const month: Opportunity[] = [];
  const quarter: Opportunity[] = [];
  const rolling: Opportunity[] = [];
  const unannounced: Opportunity[] = [];
  const recentlyClosed: Opportunity[] = [];

  for (const op of ops) {
    if (op.deadlineIsRolling || op.deadlineConfidence === "rolling") {
      rolling.push(op);
      continue;
    }
    if (!op.deadline?.trim()) {
      unannounced.push(op);
      continue;
    }
    const days = daysUntil(op.deadline);
    if (Number.isNaN(days)) {
      unannounced.push(op);
      continue;
    }
    if (days < 0) {
      if (days >= -30) recentlyClosed.push(op);
      continue;
    }
    if (days <= 7) week.push(op);
    else if (days <= 30) month.push(op);
    else if (days <= 90) quarter.push(op);
  }

  const byDeadlineAsc = (a: Opportunity, b: Opportunity) =>
    daysUntil(a.deadline) - daysUntil(b.deadline);
  const byDeadlineDesc = (a: Opportunity, b: Opportunity) =>
    daysUntil(b.deadline) - daysUntil(a.deadline);

  week.sort(byDeadlineAsc);
  month.sort(byDeadlineAsc);
  quarter.sort(byDeadlineAsc);
  recentlyClosed.sort(byDeadlineDesc);

  return {
    week,
    month,
    quarter,
    rolling: rolling.slice(0, 24),
    unannounced: unannounced.slice(0, 24),
    recentlyClosed: recentlyClosed.slice(0, 24),
  };
}

function DeadlinesPage() {
  const { opportunities } = Route.useLoaderData() as { opportunities: Opportunity[] };
  const { week, month, quarter, rolling, unannounced, recentlyClosed } = bucketize(opportunities);

  return (
    <SiteLayout>
      <section className="container-prose py-16 md:py-20">
        <p className="eyebrow text-bridge">Calendar</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">
          Deadlines
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted">
          Closing soon, rolling programs, and recently closed listings. Sort the full catalog by
          deadline on the browse page.
        </p>
        <Link
          to="/opportunities"
          search={{ sort: "deadline", status: "open" }}
          className="mt-6 inline-flex rounded-xl bg-bridge px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy"
        >
          Browse by deadline
        </Link>
      </section>

      <DeadlineBucket title="Closing in 7 days" items={week} empty="No deadlines in the next week." />
      <DeadlineBucket title="This month" items={month} empty="No additional deadlines this month." />
      <DeadlineBucket
        title="Next 3 months"
        items={quarter}
        empty="No deadlines in the following two months."
      />
      <DeadlineBucket title="Rolling" items={rolling} empty="No rolling programs listed." />
      <DeadlineBucket
        title="Date not announced"
        items={unannounced}
        empty="Every listing has a date or rolling window."
      />
      <DeadlineBucket
        title="Recently closed"
        items={recentlyClosed}
        empty="No programs closed in the last 30 days."
      />
    </SiteLayout>
  );
}

function DeadlineBucket({
  title,
  items,
  empty,
}: {
  title: string;
  items: Opportunity[];
  empty: string;
}) {
  return (
    <section className="container-prose border-t border-rule py-12">
      <h2 className="font-display text-2xl font-bold text-navy">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-4 text-ink-muted">{empty}</p>
      ) : (
        <ul className="mt-6 divide-y divide-rule border border-rule bg-surface">
          {items.map((op) => (
            <li key={op.slug}>
              <Link
                to="/opportunity/$slug"
                params={{ slug: op.slug }}
                className="flex flex-col gap-1 px-4 py-4 transition-colors hover:bg-paper sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-navy">{op.title}</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                    {op.category.replace(/-/g, " ")} · {op.country}
                  </p>
                </div>
                <div className="text-sm font-medium sm:text-right">
                  <DeadlineChip
                    deadline={op.deadline}
                    rolling={op.deadlineIsRolling}
                    confidence={op.deadlineConfidence}
                    note={op.deadlineNote}
                  />
                  {op.deadline && !op.deadlineIsRolling ? (
                    <span className="mt-1 block font-mono text-[10px] text-ink-muted">
                      {formatDate(op.deadline)}
                    </span>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
