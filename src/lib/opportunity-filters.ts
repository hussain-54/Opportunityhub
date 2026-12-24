import type { Category, Opportunity } from "@/data/opportunities";
import { getDeadlineStatus } from "@/lib/opportunity-status";

export type SortKey = "newest" | "deadline" | "title";
export type StatusFilter = "all" | "open" | "closed";

export type OpportunitySearchParams = {
  q?: string;
  category?: string;
  country?: string;
  region?: string;
  level?: string;
  fundingType?: string;
  funding?: string;
  status?: StatusFilter;
  sort?: SortKey;
  verified?: boolean;
  page?: number;
};

export function parseOpportunitySearch(search: Record<string, unknown>): OpportunitySearchParams {
  const statusRaw = typeof search.status === "string" ? search.status : undefined;
  const sortRaw = typeof search.sort === "string" ? search.sort : undefined;
  const pageRaw = Number(search.page);
  return {
    q: typeof search.q === "string" ? search.q : undefined,
    category: typeof search.category === "string" ? search.category : undefined,
    country: typeof search.country === "string" ? search.country : undefined,
    region: typeof search.region === "string" ? search.region : undefined,
    level: typeof search.level === "string" ? search.level : undefined,
    fundingType: typeof search.fundingType === "string" ? search.fundingType : undefined,
    funding: typeof search.funding === "string" ? search.funding : undefined,
    status:
      statusRaw === "open" || statusRaw === "closed" || statusRaw === "all" ? statusRaw : undefined,
    sort: sortRaw === "newest" || sortRaw === "deadline" || sortRaw === "title" ? sortRaw : undefined,
    verified:
      search.verified === true || search.verified === "1" || search.verified === "true"
        ? true
        : undefined,
    page: Number.isFinite(pageRaw) && pageRaw > 1 ? Math.floor(pageRaw) : undefined,
  };
}

export function cleanSearch(params: OpportunitySearchParams): OpportunitySearchParams {
  const next: OpportunitySearchParams = {};
  if (params.q?.trim()) next.q = params.q.trim();
  if (params.category && params.category !== "all") next.category = params.category;
  if (params.country && params.country !== "all") next.country = params.country;
  if (params.region && params.region !== "all") next.region = params.region;
  if (params.level && params.level !== "all") next.level = params.level;
  if (params.fundingType && params.fundingType !== "all") next.fundingType = params.fundingType;
  if (params.funding && params.funding !== "all") next.funding = params.funding;
  if (params.status && params.status !== "open") next.status = params.status;
  if (params.sort && params.sort !== "newest") next.sort = params.sort;
  if (params.verified) next.verified = true;
  if (params.page && params.page > 1) next.page = params.page;
  return next;
}

export function filterOpportunities(
  opportunities: Opportunity[],
  params: OpportunitySearchParams,
  catMap?: Record<string, Category>,
): Opportunity[] {
  const query = params.q?.trim().toLowerCase() ?? "";
  const category = params.category && params.category !== "all" ? params.category : null;
  const country = params.country && params.country !== "all" ? params.country : null;
  const region = params.region && params.region !== "all" ? params.region : null;
  const level = params.level && params.level !== "all" ? params.level : null;
  const fundingType =
    params.fundingType && params.fundingType !== "all" ? params.fundingType : null;
  const funding = params.funding && params.funding !== "all" ? params.funding : null;
  // Default: exclude closed; status=all includes closed
  const status = params.status ?? "open";
  const sort = params.sort ?? "newest";

  let list = opportunities.filter((op) => {
    if (category && op.category !== category) return false;
    if (country) {
      const match =
        op.hostCountrySlug === country ||
        op.country.toLowerCase() === country.toLowerCase() ||
        op.country === country ||
        (op.eligibleCountrySlugs ?? []).includes(country);
      if (!match) return false;
    }
    if (region) {
      const regions = new Set([op.regionSlug, ...(op.eligibleRegionSlugs ?? [])].filter(Boolean));
      if (!regions.has(region) && region !== "global") return false;
    }
    if (level && !(op.degreeLevels ?? []).includes(level)) return false;
    if (fundingType && (op.fundingType ?? "unspecified") !== fundingType) return false;
    if (funding && op.funding !== funding) return false;
    if (params.verified && !op.verified) return false;

    if (status === "open") {
      if (op.deadlineIsRolling || op.deadlineConfidence === "rolling") return true;
      const ds = getDeadlineStatus(op.deadline);
      if (ds === "closed") return false;
    }
    if (status === "closed") {
      if (op.deadlineIsRolling || op.deadlineConfidence === "rolling") return false;
      if (getDeadlineStatus(op.deadline) !== "closed") return false;
    }

    if (query) {
      const haystack = [
        op.title,
        op.country,
        op.excerpt,
        op.organizer,
        op.category,
        catMap?.[op.category]?.label,
        ...(op.degreeLevelLabels ?? []),
        op.fundingType,
        op.funding,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  list = [...list].sort((a, b) => {
    if (sort === "title") return a.title.localeCompare(b.title);
    if (sort === "deadline") {
      const da = a.deadlineIsRolling
        ? Number.POSITIVE_INFINITY
        : a.deadline
          ? new Date(a.deadline).getTime()
          : Number.POSITIVE_INFINITY;
      const db = b.deadlineIsRolling
        ? Number.POSITIVE_INFINITY
        : b.deadline
          ? new Date(b.deadline).getTime()
          : Number.POSITIVE_INFINITY;
      return da - db;
    }
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  return list;
}
