import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { listOpportunities } from "@/lib/content";
import type { Opportunity } from "@/data/opportunities";
import { daysUntil, deadlineLabel, formatDate } from "@/lib/format";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/deadlines")({
  loader: async () => {
    const opportunities = await listOpportunities();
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
  const rolling: Opportunity[] = [];

  for (const op of ops) {
    if (op.deadlineIsRolling || !op.deadline?.trim()) {
      rolling.push(op);
      continue;
    }
    const days = daysUntil(op.deadline);
    if (Number.isNaN(days) || days < 0) continue;
    if (days <= 7) week.push(op);
    else if (days <= 30) month.push(op);
  }

  const byDeadline = (a: Opportunity, b: Opportunity) =>
    daysUntil(a.deadline) - daysUntil(b.deadline);

  week.sort(byDeadline);
  month.sort(byDeadline);
  return { week, month, rolling: rolling.slice(0, 12) };
}

function DeadlinesPage() {
  const { opportunities } = Route.useLoaderData() as { opportunities: Opportunity[] };
  const { week, month, rolling } = bucketize(opportunities);

  return (
    <SiteLayout>
      <section className="container-prose py-16 md:py-20">
        <p className="eyebrow text-bridge">Calendar</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">
          Deadlines
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted">
          Closing soon and rolling programs. Sort the full catalog by deadline on the browse page.
        </p>
        <Link
          to="/opportunities"
          search={{ sort: "deadline", status: "open" }}
          className="mt-6 inline-flex rounded-xl bg-bridge px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy"
        >
          Browse by deadline
        </Link>
      </section>

      <DeadlineBucket title="Next 7 days" items={week} empty="No deadlines in the next week." />
      <DeadlineBucket title="Next 30 days" items={month} empty="No additional deadlines this month." />
      <DeadlineBucket title="Rolling / open" items={rolling} empty="No rolling programs listed." />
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
                <div className="text-sm font-medium text-danger sm:text-right">
                  {op.deadlineIsRolling || !op.deadline
                    ? "Rolling"
                    : `${deadlineLabel(op.deadline)} · ${formatDate(op.deadline)}`}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
