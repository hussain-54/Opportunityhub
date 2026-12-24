import { createFileRoute } from "@tanstack/react-router";
import { OpportunityBrowse } from "@/components/site/OpportunityBrowse";
import { browsePublicOpportunities, listCategories } from "@/lib/content";
import { listCountries, listDegreeLevels, listRegions } from "@/lib/taxonomy";
import type { Country, DegreeLevel, Region } from "@/lib/taxonomy";
import { parseOpportunitySearch } from "@/lib/opportunity-filters";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/opportunities")({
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
      { title: pageTitle("Opportunities") },
      {
        name: "description",
        content:
          "Search scholarships, fellowships, internships, grants, and jobs by country, degree level, funding, and deadline.",
      },
      { property: "og:title", content: `${BRAND_NAME} — Opportunities` },
      {
        property: "og:description",
        content: "Filter verified opportunities by country, degree, funding, and deadline.",
      },
      { property: "og:url", content: absoluteUrl("/opportunities") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/opportunities") }],
  }),
  component: OpportunitiesRoute,
  errorComponent: () => (
    <div className="container-prose py-24 text-center text-danger">
      Opportunities are temporarily unavailable.
    </div>
  ),
});

function OpportunitiesRoute() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  return <OpportunityBrowse data={data} search={search} heading="Opportunities" from="/opportunities" />;
}
