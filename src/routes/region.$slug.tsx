import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { listCategories, listOpportunitiesForRegion, buildCategoryMap } from "@/lib/content";
import type { Category, Opportunity } from "@/data/opportunities";
import type { Region } from "@/lib/taxonomy";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/region/$slug")({
  loader: async ({ params }) => {
    const [{ region, opportunities }, categories] = await Promise.all([
      listOpportunitiesForRegion(params.slug),
      listCategories(),
    ]);
    if (!region) throw notFound();
    return { region, opportunities, categories };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: pageTitle("Region") }] };
    const { region } = loaderData;
    return {
      meta: [
        { title: pageTitle(`${region.name} opportunities`) },
        {
          name: "description",
          content: `Scholarships, fellowships, and programs hosted in ${region.name}.`,
        },
        { property: "og:title", content: pageTitle(region.name) },
        { property: "og:url", content: absoluteUrl(`/region/${params.slug}`) },
      ],
      links: [{ rel: "canonical", href: absoluteUrl(`/region/${params.slug}`) }],
    };
  },
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-prose py-32 text-center">
        <h1 className="font-display text-4xl text-navy">Region not found</h1>
        <Link to="/opportunities" className="mt-6 inline-flex rounded-xl bg-navy px-5 py-3 text-xs font-mono font-bold uppercase tracking-widest text-white">
          Browse opportunities
        </Link>
      </div>
    </SiteLayout>
  ),
  component: RegionPage,
});

function RegionPage() {
  const { region, opportunities, categories } = Route.useLoaderData() as {
    region: Region;
    opportunities: Opportunity[];
    categories: Category[];
  };
  const catMap = buildCategoryMap(categories);

  return (
    <SiteLayout>
      <section className="container-prose pb-10 pt-16">
        <span className="eyebrow text-bridge">Region</span>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-6xl">
          {region.name}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-muted">
          {opportunities.length} live{" "}
          {opportunities.length === 1 ? "opportunity" : "opportunities"} linked to this region.
        </p>
        <Link
          to="/opportunities"
          search={{ region: region.slug }}
          className="mt-6 inline-flex text-sm font-semibold text-bridge hover:underline"
        >
          Open in filters
        </Link>
      </section>
      <section className="container-prose pb-20">
        {opportunities.length === 0 ? (
          <div className="rounded-2xl border border-rule bg-surface p-16 text-center">
            <p className="font-display text-2xl text-navy">No listings mapped yet</p>
            <p className="mt-2 text-ink-muted">
              Taxonomy seeding is live; host-country links will populate as editors update records.
            </p>
          </div>
        ) : (
          <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
            {opportunities.map((op) => (
              <OpportunityCard key={op.slug} opportunity={op} category={catMap[op.category]} />
            ))}
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
