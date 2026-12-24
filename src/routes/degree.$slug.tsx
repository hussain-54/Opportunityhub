import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { EmptyState } from "@/components/site/EmptyState";
import { browsePublicOpportunities, listCategories, buildCategoryMap } from "@/lib/content";
import { listDegreeLevels } from "@/lib/taxonomy";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/degree/$slug")({
  loader: async ({ params }) => {
    const levels = await listDegreeLevels();
    const level = levels.find((item) => item.slug === params.slug) ?? null;
    if (!level) throw notFound();
    const [categories, browse] = await Promise.all([
      listCategories(),
      browsePublicOpportunities({ level: level.slug, status: "all" }),
    ]);
    return { level, items: browse.items, total: browse.total, categories };
  },
  head: ({ loaderData, params }) => ({
    meta: [
      { title: pageTitle(loaderData?.level.name || "Degree level") },
      { property: "og:url", content: absoluteUrl(`/degree/${params.slug}`) },
    ],
    links: [{ rel: "canonical", href: absoluteUrl(`/degree/${params.slug}`) }],
  }),
  component: DegreePage,
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-prose py-24 text-center">
        <h1 className="font-display text-4xl text-navy">Degree level not found</h1>
        <Link to="/opportunities" className="mt-6 inline-flex text-bridge">
          Browse opportunities
        </Link>
      </div>
    </SiteLayout>
  ),
});

function DegreePage() {
  const { level, items, total, categories } = Route.useLoaderData();
  const catMap = buildCategoryMap(categories);
  return (
    <SiteLayout>
      <section className="container-prose py-16">
        <p className="eyebrow text-bridge">Degree level</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-navy">{level.name}</h1>
        <p className="mt-3 text-ink-muted">
          {total} live {total === 1 ? "opportunity" : "opportunities"} tagged for this level.
        </p>
      </section>
      <section className="container-prose pb-20">
        {total === 0 ? (
          <EmptyState
            title="No published listings for this degree level"
            body="New verified opportunities will appear here after editorial review."
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((op) => (
              <OpportunityCard key={op.slug} opportunity={op} category={catMap[op.category]} />
            ))}
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
