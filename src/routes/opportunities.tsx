import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Fragment, useMemo, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { OpportunityFilters } from "@/components/site/OpportunityFilters";
import { AdSlot } from "@/components/site/AdSlot";
import { listCategories, listOpportunities, buildCategoryMap } from "@/lib/content";
import { listCountries, listDegreeLevels, listRegions } from "@/lib/taxonomy";
import type { Category, Opportunity } from "@/data/opportunities";
import type { Country, DegreeLevel, Region } from "@/lib/taxonomy";
import {
  cleanSearch,
  filterOpportunities,
  parseOpportunitySearch,
  type OpportunitySearchParams,
} from "@/lib/opportunity-filters";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/opportunities")({
  validateSearch: (search: Record<string, unknown>) => parseOpportunitySearch(search),
  loader: async () => {
    const [categories, opportunities, regions, countries, levels] = await Promise.all([
      listCategories(),
      listOpportunities(),
      listRegions().catch(() => [] as Region[]),
      listCountries().catch(() => [] as Country[]),
      listDegreeLevels().catch(() => [] as DegreeLevel[]),
    ]);
    return { categories, opportunities, regions, countries, levels };
  },
  head: () => ({
    meta: [
      { title: pageTitle("Browse Opportunities") },
      {
        name: "description",
        content:
          "Search and filter scholarships, fellowships, grants, accelerators, internships, and programs by category, country, funding, and deadline.",
      },
      { property: "og:title", content: `${BRAND_NAME} — Browse Opportunities` },
      {
        property: "og:description",
        content: "Filter live opportunities by category, country, funding, and deadline.",
      },
      { property: "og:url", content: absoluteUrl("/opportunities") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/opportunities") }],
  }),
  component: OpportunitiesPage,
});

const PAGE_SIZE = 24;

function OpportunitiesPage() {
  const navigate = useNavigate({ from: "/opportunities" });
  const { categories, opportunities, regions, countries, levels } = Route.useLoaderData() as {
    categories: Category[];
    opportunities: Opportunity[];
    regions: Region[];
    countries: Country[];
    levels: DegreeLevel[];
  };
  const search = Route.useSearch();
  const catMap = buildCategoryMap(categories);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const filtered = useMemo(
    () => filterOpportunities(opportunities, search, catMap),
    [opportunities, search, catMap],
  );

  const countryFallback = useMemo(
    () => Array.from(new Set(opportunities.map((o) => o.country).filter(Boolean))).sort(),
    [opportunities],
  );

  function onFiltersChange(next: OpportunitySearchParams) {
    setVisible(PAGE_SIZE);
    navigate({
      search: cleanSearch(next),
      replace: true,
    });
  }

  const page = filtered.slice(0, visible);

  return (
    <SiteLayout>
      <section className="container-prose pb-10 pt-16">
        <span className="eyebrow text-bridge">Discover</span>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-6xl">
          All opportunities
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-muted">
          {filtered.length} {filtered.length === 1 ? "listing" : "listings"} match your filters.
          {search.status === "open" ? " Showing programs with open or rolling deadlines." : ""}
        </p>
        <div className="mt-10">
          <OpportunityFilters
            value={search}
            onChange={onFiltersChange}
            categories={categories}
            countries={countries}
            countryFallback={countryFallback}
            regions={regions}
            levels={levels}
          />
        </div>
      </section>

      <section className="container-prose pb-20">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-rule bg-surface p-16 text-center">
            <p className="font-display text-2xl text-navy">No opportunities match those filters.</p>
            <p className="mt-2 text-ink-muted">Try widening your search or clearing status filters.</p>
          </div>
        ) : (
          <>
            <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {page.map((op, idx) => (
                <Fragment key={op.slug}>
                  <OpportunityCard opportunity={op} category={catMap[op.category]} />
                  {idx === 2 && (
                    <div className="md:col-span-2 lg:col-span-3">
                      <AdSlot format="leaderboard" />
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
            {visible < filtered.length && (
              <div className="mt-12 text-center">
                <button
                  type="button"
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  className="rounded-xl bg-navy px-8 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-bridge"
                >
                  Load more ({filtered.length - visible} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </SiteLayout>
  );
}
