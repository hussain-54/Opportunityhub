import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { OpportunityFilters } from "@/components/site/OpportunityFilters";
import { AdSlot } from "@/components/site/AdSlot";
import { getCategoryBySlug, listOpportunities } from "@/lib/content";
import { listCountries, listDegreeLevels, listRegions } from "@/lib/taxonomy";
import type { Category, Opportunity } from "@/data/opportunities";
import type { Country, DegreeLevel, Region } from "@/lib/taxonomy";
import {
  cleanSearch,
  filterOpportunities,
  parseOpportunitySearch,
  type OpportunitySearchParams,
} from "@/lib/opportunity-filters";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/category/$slug")({
  validateSearch: (search: Record<string, unknown>) => parseOpportunitySearch(search),
  loader: async ({ params }) => {
    const cat = await getCategoryBySlug(params.slug);
    if (!cat) throw notFound();
    const [items, regions, countries, levels] = await Promise.all([
      listOpportunities({ category: cat.slug }),
      listRegions().catch(() => [] as Region[]),
      listCountries().catch(() => [] as Country[]),
      listDegreeLevels().catch(() => [] as DegreeLevel[]),
    ]);
    return { cat, items, regions, countries, levels };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: pageTitle("Category") }] };
    const { cat } = loaderData;
    return {
      meta: [
        { title: pageTitle(`${cat.label} opportunities`) },
        { name: "description", content: `${cat.blurb} Live listings with official links where available.` },
        { property: "og:title", content: pageTitle(cat.label) },
        { property: "og:description", content: cat.blurb },
        { property: "og:url", content: absoluteUrl(`/category/${params.slug}`) },
      ],
      links: [{ rel: "canonical", href: absoluteUrl(`/category/${params.slug}`) }],
    };
  },
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-prose py-32 text-center">
        <h1 className="font-display text-4xl text-navy">Category not found</h1>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-xl bg-navy px-5 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge"
        >
          Back to home
        </Link>
      </div>
    </SiteLayout>
  ),
  errorComponent: () => (
    <SiteLayout>
      <div className="container-prose py-32 text-center text-danger">Something went wrong.</div>
    </SiteLayout>
  ),
  component: CategoryPage,
});

const PAGE_SIZE = 24;

function CategoryPage() {
  const navigate = useNavigate({ from: "/category/$slug" });
  const { cat, items, regions, countries, levels } = Route.useLoaderData() as {
    cat: Category;
    items: Opportunity[];
    regions: Region[];
    countries: Country[];
    levels: DegreeLevel[];
  };
  const search = Route.useSearch();
  const [visible, setVisible] = useState(PAGE_SIZE);

  const filtered = useMemo(
    () => filterOpportunities(items, { ...search, category: cat.slug }),
    [items, search, cat.slug],
  );

  const countryFallback = useMemo(
    () => Array.from(new Set(items.map((o) => o.country).filter(Boolean))).sort(),
    [items],
  );

  function onFiltersChange(next: OpportunitySearchParams) {
    setVisible(PAGE_SIZE);
    navigate({
      search: cleanSearch({ ...next, category: undefined }),
      replace: true,
    });
  }

  return (
    <SiteLayout>
      <section className="container-prose pb-10 pt-16">
        <span className="eyebrow text-bridge">Category</span>
        <h1 className="mt-3 font-display text-5xl font-bold tracking-tight text-navy md:text-7xl">
          {cat.label}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-muted">{cat.blurb}</p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-widest text-ink-muted/70">
          {filtered.length} matching {filtered.length === 1 ? "opportunity" : "opportunities"}
        </p>
        <div className="mt-8">
          <OpportunityFilters
            value={{ ...search, category: cat.slug }}
            onChange={onFiltersChange}
            categories={[cat]}
            countries={countries}
            countryFallback={countryFallback}
            regions={regions}
            levels={levels}
            showCategory={false}
          />
        </div>
      </section>

      <section className="container-prose pb-20">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-rule p-16 text-center">
            <p className="font-display text-2xl text-navy">No live opportunities right now.</p>
            <p className="mt-2 text-ink-muted">Try clearing filters or check back soon.</p>
          </div>
        ) : (
          <>
            <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {filtered.slice(0, visible).map((op) => (
                <OpportunityCard key={op.slug} opportunity={op} category={cat} />
              ))}
            </div>
            {visible < filtered.length && (
              <div className="mt-12 text-center">
                <button
                  type="button"
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  className="rounded-xl bg-navy px-8 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge"
                >
                  Load more
                </button>
              </div>
            )}
          </>
        )}
        <div className="mt-16">
          <AdSlot format="leaderboard" />
        </div>
      </section>
    </SiteLayout>
  );
}
