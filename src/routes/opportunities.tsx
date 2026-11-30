import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { OpportunityFilters } from "@/components/site/OpportunityFilters";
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
      { title: pageTitle("Fully Funded Scholarships") },
      {
        name: "description",
        content:
          "Search fully funded scholarships and related opportunities by country, degree level, and deadline. Toggle to include partially funded listings.",
      },
      { property: "og:title", content: `${BRAND_NAME} — Fully Funded Scholarships` },
      {
        property: "og:description",
        content: "Filter fully funded scholarships by country, degree, and deadline.",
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
        <span className="eyebrow text-bridge">Browse</span>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-navy md:text-5xl">
          Opportunities
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted md:text-lg">
          {filtered.length} {filtered.length === 1 ? "listing" : "listings"} match your filters.
          {search.fundingType === "all"
            ? " Including partially funded programs."
            : " Showing fully funded by default — adjust filters to explore more."}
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
          <div className="border border-rule bg-surface p-12 text-center md:p-16">
            <p className="font-display text-2xl text-navy">No opportunities match those filters.</p>
            <p className="mt-2 text-ink-muted">Try widening your search, clearing a filter, or browsing by category.</p>
            <button
              type="button"
              onClick={() => onFiltersChange({ fundingType: "fully_funded", status: "open" })}
              className="mt-6 rounded bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-bridge"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
              {page.map((op) => (
                <OpportunityCard key={op.slug} opportunity={op} category={catMap[op.category]} showReadTime />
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
