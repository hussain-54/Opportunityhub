import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { OpportunityFilters } from "@/components/site/OpportunityFilters";
import { EmptyState } from "@/components/site/EmptyState";
import { AdSlot } from "@/components/site/AdSlot";
import { browsePublicOpportunities, getCategoryBySlug } from "@/lib/content";
import { listCountries, listDegreeLevels, listRegions } from "@/lib/taxonomy";
import type { Category, Opportunity } from "@/data/opportunities";
import type { Country, DegreeLevel, Region } from "@/lib/taxonomy";
import {
  cleanSearch,
  parseOpportunitySearch,
  type OpportunitySearchParams,
} from "@/lib/opportunity-filters";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/category/$slug")({
  validateSearch: (search: Record<string, unknown>) => parseOpportunitySearch(search),
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const cat = await getCategoryBySlug(params.slug);
    if (!cat) throw notFound();
    const [browse, regions, countries, levels] = await Promise.all([
      browsePublicOpportunities({ ...deps, category: cat.slug }),
      listRegions().catch(() => [] as Region[]),
      listCountries().catch(() => [] as Country[]),
      listDegreeLevels().catch(() => [] as DegreeLevel[]),
    ]);
    return {
      cat,
      items: browse.items,
      total: browse.total,
      page: browse.page,
      pageSize: browse.pageSize,
      regions,
      countries,
      levels,
    };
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

function CategoryPage() {
  const navigate = useNavigate({ from: "/category/$slug" });
  const { cat, items, total, page, pageSize, regions, countries, levels } = Route.useLoaderData() as {
    cat: Category;
    items: Opportunity[];
    total: number;
    page: number;
    pageSize: number;
    regions: Region[];
    countries: Country[];
    levels: DegreeLevel[];
  };
  const search = Route.useSearch();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  function onFiltersChange(next: OpportunitySearchParams) {
    navigate({
      search: cleanSearch({ ...next, category: undefined, page: undefined }),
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
          {total} matching {total === 1 ? "opportunity" : "opportunities"}
        </p>
        <div className="mt-8">
          <OpportunityFilters
            value={{ ...search, category: cat.slug }}
            onChange={onFiltersChange}
            categories={[cat]}
            countries={countries}
            countryFallback={[]}
            regions={regions}
            levels={levels}
            showCategory={false}
          />
        </div>
      </section>

      <section className="container-prose pb-8">
        <AdSlot placement="leaderboard" />
      </section>

      <section className="container-prose pb-20">
        {total === 0 ? (
          <EmptyState
            title="No published opportunities in this category yet"
            body="Verified listings will appear here after editorial review. Try another category or check back soon."
          />
        ) : (
          <>
            <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {items.map((op) => (
                <OpportunityCard key={op.slug} opportunity={op} category={cat} />
              ))}
            </div>
            {pageCount > 1 && (
              <nav className="mt-12 flex items-center justify-center gap-3" aria-label="Pagination">
                {page > 1 ? (
                  <Link
                    to="/category/$slug"
                    params={{ slug: cat.slug }}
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
                    to="/category/$slug"
                    params={{ slug: cat.slug }}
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
