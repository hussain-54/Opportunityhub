import { createServerFn } from "@tanstack/react-start";
import { listCategories, listLatestFullyFunded, listOpportunities } from "@/lib/content";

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

/** Published opportunities for public client/saved reads. Runs on the server. */
export const fetchPublicOpportunities = createServerFn({ method: "GET" }).handler(async () => {
  return listOpportunities();
});
