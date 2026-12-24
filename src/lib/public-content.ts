import { createServerFn } from "@tanstack/react-start";
import { listCategories, listLatestFullyFunded, listOpportunities, listOpportunitiesBySlugs } from "@/lib/content";

/** Public category list for client components. Runs on the server. */
export const fetchPublicCategories = createServerFn({ method: "GET" }).handler(async () => {
  return listCategories();
});

/** Newest published listings for the header strip. Runs on the server. */
export const fetchLatestFullyFunded = createServerFn({ method: "GET" })
  .validator((data: { limit?: number } | undefined) => ({
    limit: typeof data?.limit === "number" && data.limit > 0 ? Math.min(data.limit, 24) : 6,
  }))
  .handler(async ({ data }) => {
    return listLatestFullyFunded(data.limit);
  });

/** Published opportunities for public client reads. Runs on the server. */
export const fetchPublicOpportunities = createServerFn({ method: "GET" }).handler(async () => {
  return listOpportunities({ limit: 48 });
});

export const fetchPublicOpportunitiesBySlugs = createServerFn({ method: "GET" })
  .validator((data: { slugs: string[] }) => data)
  .handler(async ({ data }) => {
    return listOpportunitiesBySlugs(Array.isArray(data.slugs) ? data.slugs : []);
  });
