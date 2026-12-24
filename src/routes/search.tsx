import { createFileRoute } from "@tanstack/react-router";
import { OpportunityBrowse } from "@/components/site/OpportunityBrowse";
import { parseOpportunitySearch } from "@/lib/opportunity-filters";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { browsePublicOpportunities, listCategories } from "@/lib/content";
import { listCountries, listDegreeLevels, listRegions } from "@/lib/taxonomy";
import type { Country, DegreeLevel, Region } from "@/lib/taxonomy";

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>) => parseOpportunitySearch(search),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const [categories, browse, regions, countries, levels] = await Promise.all([
      listCategories(),
      browsePublicOpportunities(deps),
      listRegions().catch(() => [] as Region[]),
      listCountries().catch(() => [] as Country[]),
      listDegreeLevels().catch(() => [] as DegreeLevel[]),
    ]);
    return {
      categories,
      opportunities: browse.items,
      total: browse.total,
      page: browse.page,
      pageSize: browse.pageSize,
      regions,
      countries,
      levels,
    };
  },
  head: () => ({
    meta: [
      { title: pageTitle("Search") },
      { name: "description", content: "Search FutureBridge opportunities by keyword, category, region, and deadline." },
      { property: "og:url", content: absoluteUrl("/search") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/search") }],
  }),
  component: SearchPage,
  errorComponent: () => (
    <div className="container-prose py-24 text-center text-danger">Search is temporarily unavailable.</div>
  ),
});

function SearchPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  return <OpportunityBrowse data={data} search={search} heading="Search" from="/search" />;
}
