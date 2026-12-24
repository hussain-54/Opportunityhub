import { Link, useNavigate } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { OpportunityFilters } from "@/components/site/OpportunityFilters";
import { EmptyState } from "@/components/site/EmptyState";
import { AdSlot } from "@/components/site/AdSlot";
import { buildCategoryMap } from "@/lib/content";
import type { Category, Opportunity } from "@/data/opportunities";
import type { Country, DegreeLevel, Region } from "@/lib/taxonomy";
import { cleanSearch, type OpportunitySearchParams } from "@/lib/opportunity-filters";

export type OpportunityBrowseData = {
  categories: Category[];
  opportunities: Opportunity[];
  total: number;
  page: number;
  pageSize: number;
  regions: Region[];
  countries: Country[];
  levels: DegreeLevel[];
};

export function OpportunityBrowse({
  data,
  search,
  heading,
  from,
}: {
  data: OpportunityBrowseData;
  search: OpportunitySearchParams;
  heading: string;
  from: "/opportunities" | "/search";
}) {
  const navigate = useNavigate({ from });
  const { categories, opportunities, total, page, pageSize, regions, countries, levels } = data;
  const catMap = buildCategoryMap(categories);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  function onFiltersChange(next: OpportunitySearchParams) {
    navigate({
      search: cleanSearch({ ...next, page: undefined }),
      replace: true,
    });
  }

  return (
    <SiteLayout>
      <section className="container-prose pb-10 pt-16">
        <span className="eyebrow text-bridge">Browse</span>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-navy md:text-5xl">
          {heading}
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted md:text-lg">
          {total} {total === 1 ? "listing" : "listings"} match your filters.
        </p>
        <div className="mt-10">
          <OpportunityFilters
            value={search}
            onChange={onFiltersChange}
            categories={categories}
            countries={countries}
            countryFallback={[]}
            regions={regions}
            levels={levels}
          />
        </div>
      </section>

      <section className="container-prose pb-8">
        <AdSlot placement="leaderboard" />
      </section>

      <section className="container-prose pb-20">
        {total === 0 ? (
          <EmptyState
            title={
              search.q || search.category || search.country || search.region || search.level
                ? "No opportunities match those filters"
                : "No published opportunities yet"
            }
            body={
              search.q || search.category || search.country || search.region || search.level
                ? "Try widening your search, clearing a filter, or browsing by category."
                : "Verified listings will appear here after editorial review. Check back soon or subscribe for updates."
            }
          />
        ) : (
          <>
            <div className="grid gap-x-6 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
              {opportunities.map((op) => (
                <OpportunityCard key={op.slug} opportunity={op} category={catMap[op.category]} showReadTime />
              ))}
            </div>
            {pageCount > 1 && (
              <nav className="mt-12 flex items-center justify-center gap-3" aria-label="Pagination">
                {page > 1 ? (
                  <Link
                    to={from}
                    search={cleanSearch({ ...search, page: page - 1 })}
                    className="rounded border border-rule px-4 py-2 text-sm font-semibold text-navy hover:border-bridge"
                  >
                    Previous
                  </Link>
                ) : null}
                <span className="text-sm text-ink-muted">
                  Page {page} of {pageCount}
                </span>
                {page < pageCount ? (
                  <Link
                    to={from}
                    search={cleanSearch({ ...search, page: page + 1 })}
                    className="rounded border border-rule px-4 py-2 text-sm font-semibold text-navy hover:border-bridge"
                  >
                    Next
                  </Link>
                ) : null}
              </nav>
            )}
          </>
        )}
      </section>
    </SiteLayout>
  );
}
