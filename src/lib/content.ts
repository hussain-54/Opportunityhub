import { supabase } from "@/integrations/supabase/client";
import { resolveImage } from "./images";
import type { Opportunity, Category, BlogPost, OpportunityFaq } from "@/data/opportunities";
import { BRAND_EDITORS } from "@/lib/brand";
import { daysUntil } from "@/lib/format";
import { isFullyFunded } from "@/lib/listing-display";
import { listCountries, listRegions, type Country, type Region } from "@/lib/taxonomy";

const OPPORTUNITY_SELECT = `
  *,
  countries:host_country_id(name, slug, iso2, region_id, regions(slug)),
  organizations:organization_id(id, name, slug, logo_url),
  opportunity_levels(degree_levels(slug, name))
`;

const OPPORTUNITY_DETAIL_SELECT = `
  ${OPPORTUNITY_SELECT},
  opportunity_faqs(question, answer, sort_order)
`;

function mapOpportunity(r: any): Opportunity {
  const levels = Array.isArray(r.opportunity_levels)
    ? r.opportunity_levels
        .map((row: any) => row?.degree_levels)
        .filter(Boolean)
    : [];

  const faqs: OpportunityFaq[] | undefined = Array.isArray(r.opportunity_faqs)
    ? [...r.opportunity_faqs]
        .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((f: any) => ({
          question: f.question,
          answer: f.answer,
          sortOrder: f.sort_order ?? 0,
        }))
    : undefined;

  const host = r.countries ?? null;
  const org = r.organizations ?? null;

  return {
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt ?? "",
    image: resolveImage(r.image, r.slug),
    category: r.category_slug,
    country: host?.name ?? r.country ?? "",
    deadline: r.deadline ?? "",
    funding: r.funding ?? "",
    fundingAmount: r.funding_amount ?? undefined,
    fundingType: r.funding_type ?? "unspecified",
    fundingDetails: r.funding_details ?? undefined,
    organizer: org?.name ?? r.organizer ?? "",
    organizationId: org?.id ?? r.organization_id ?? undefined,
    organizationSlug: org?.slug ?? undefined,
    organizationName: org?.name ?? undefined,
    organizationLogoUrl: org?.logo_url ?? undefined,
    eligibility: r.eligibility ?? [],
    benefits: r.benefits ?? [],
    documents: r.documents ?? [],
    process: r.process ?? [],
    overview: r.overview ?? [],
    contentHtml: r.content_html ?? undefined,
    officialUrl: r.official_url ?? "",
    applicationUrl: r.application_url ?? undefined,
    eligibilitySummary: r.eligibility_summary ?? undefined,
    deadlineIsRolling: r.deadline_is_rolling ?? false,
    deadlineConfidence: r.deadline_confidence ?? "unknown",
    deadlineNote: r.deadline_note ?? undefined,
    sourceUrl: r.source_url ?? undefined,
    officialUrlIsPlaceholder: r.official_url_is_placeholder ?? false,
    applicationFeeNote: r.application_fee_note ?? undefined,
    needsVerification: r.needs_verification ?? false,
    isTestData: r.is_test_data ?? false,
    verified: r.is_verified ?? false,
    verifiedAt: r.verified_at ?? undefined,
    featured: r.featured ?? false,
    trending: r.trending ?? false,
    status: r.status ?? (r.published ? "published" : "draft"),
    hostCountryId: r.host_country_id ?? undefined,
    hostCountrySlug: host?.slug ?? undefined,
    hostCountryIso2: host?.iso2 ?? undefined,
    regionSlug: host?.regions?.slug ?? undefined,
    degreeLevels: levels.map((l: any) => l.slug).filter(Boolean),
    degreeLevelLabels: levels.map((l: any) => l.name).filter(Boolean),
    faqs,
    publishedAt: r.published_at ?? r.created_at,
    readingMinutes: r.reading_minutes ?? 5,
    saveCount: r.save_count ?? 0,
  };
}

function mapCategory(r: any): Category {
  return {
    slug: r.slug,
    label: r.label,
    icon: r.icon ?? "Sparkles",
    blurb: r.blurb ?? "",
  };
}

function mapBlogPost(r: any): BlogPost {
  return {
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt ?? "",
    category: r.category ?? "Editorial",
    author: r.author ?? BRAND_EDITORS,
    publishedAt: r.published_at ?? r.created_at,
    readingMinutes: r.reading_minutes ?? 5,
    image: resolveImage(r.image),
    body: r.body ?? [],
  };
}

async function queryOpportunities(
  select: string,
  opts?: {
    published?: boolean;
    category?: string;
    featured?: boolean;
    trending?: boolean;
    limit?: number;
  },
) {
  let q = supabase.from("opportunities").select(select);
  if (opts?.published !== false) q = q.eq("published", true);
  if (opts?.category) q = q.eq("category_slug", opts.category);
  if (opts?.featured) q = q.eq("featured", true);
  if (opts?.trending) q = q.eq("trending", true);
  q = q.order("published_at", { ascending: false });
  if (opts?.limit) q = q.limit(opts.limit);
  return q;
}

export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("label", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapCategory);
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data ? mapCategory(data) : null;
}

export async function listOpportunities(opts?: {
  published?: boolean;
  category?: string;
  featured?: boolean;
  trending?: boolean;
  limit?: number;
}): Promise<Opportunity[]> {
  const rich = await queryOpportunities(OPPORTUNITY_SELECT, opts);
  if (!rich.error) return (rich.data ?? []).map(mapOpportunity);

  // Fallback when Phase 2 joins are not available yet
  const plain = await queryOpportunities("*", opts);
  if (plain.error) throw plain.error;
  return (plain.data ?? []).map(mapOpportunity);
}

export async function getOpportunityBySlug(
  slug: string,
  opts?: { published?: boolean },
): Promise<Opportunity | null> {
  let rich = supabase.from("opportunities").select(OPPORTUNITY_DETAIL_SELECT).eq("slug", slug);
  if (opts?.published !== false) rich = rich.eq("published", true);
  const richResult = await rich.maybeSingle();
  if (!richResult.error && richResult.data) return mapOpportunity(richResult.data);

  let plain = supabase.from("opportunities").select("*").eq("slug", slug);
  if (opts?.published !== false) plain = plain.eq("published", true);
  const { data, error } = await plain.maybeSingle();
  if (error) throw error;
  return data ? mapOpportunity(data) : null;
}

export async function listClosingSoon(limit = 8): Promise<Opportunity[]> {
  const all = await listOpportunities();
  return all
    .filter((o) => {
      if (!isFullyFunded(o)) return false;
      if (o.deadlineIsRolling || o.deadlineConfidence === "rolling") return false;
      if (!o.deadline?.trim()) return false;
      const days = daysUntil(o.deadline);
      return !Number.isNaN(days) && days >= 0 && days <= 30;
    })
    .sort((a, b) => daysUntil(a.deadline) - daysUntil(b.deadline))
    .slice(0, limit);
}

/** Newest fully funded listings for the header strip / homepage. */
export async function listLatestFullyFunded(limit = 6): Promise<Opportunity[]> {
  const all = await listOpportunities({ limit: Math.max(limit * 4, 40) });
  const funded = all.filter(isFullyFunded);
  return (funded.length > 0 ? funded : all).slice(0, limit);
}

export async function listOpportunitiesForRegion(regionSlug: string): Promise<{
  region: Region | null;
  opportunities: Opportunity[];
}> {
  const regions = await listRegions().catch(() => [] as Region[]);
  const region = regions.find((r) => r.slug === regionSlug) ?? null;
  const all = await listOpportunities();
  const opportunities = all.filter((o) => o.regionSlug === regionSlug);
  return { region, opportunities };
}

export async function listOpportunitiesForCountry(countrySlug: string): Promise<{
  country: Country | null;
  opportunities: Opportunity[];
}> {
  const countries = await listCountries().catch(() => [] as Country[]);
  const country = countries.find((c) => c.slug === countrySlug) ?? null;
  const all = await listOpportunities();
  const opportunities = all.filter((o) => {
    if (o.hostCountrySlug === countrySlug) return true;
    if (country && o.country.toLowerCase() === country.name.toLowerCase()) return true;
    return false;
  });
  return { country, opportunities };
}

export async function listBlogPosts(opts?: { published?: boolean; limit?: number }): Promise<BlogPost[]> {
  let q = supabase.from("blog_posts").select("*");
  if (opts?.published !== false) q = q.eq("published", true);
  q = q.order("published_at", { ascending: false });
  if (opts?.limit) q = q.limit(opts.limit);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(mapBlogPost);
}

export async function getBlogPostBySlug(
  slug: string,
  opts?: { published?: boolean },
): Promise<BlogPost | null> {
  let q = supabase.from("blog_posts").select("*").eq("slug", slug);
  if (opts?.published !== false) q = q.eq("published", true);
  const { data, error } = await q.maybeSingle();
  if (error) throw error;
  return data ? mapBlogPost(data) : null;
}

export function buildCategoryMap(cats: Category[]): Record<string, Category> {
  return Object.fromEntries(cats.map((c) => [c.slug, c]));
}

export type OrganizationPublic = {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  websiteUrl?: string;
  description?: string;
  country?: string;
};

function mapOrganization(r: any): OrganizationPublic {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    logoUrl: r.logo_url ?? undefined,
    websiteUrl: r.website_url ?? undefined,
    description: r.description ?? undefined,
    country: r.country ?? undefined,
  };
}

export async function getOrganizationBySlug(slug: string): Promise<OrganizationPublic | null> {
  const { data, error } = await supabase
    .from("organizations")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    if (error.code === "PGRST205") return null;
    throw error;
  }
  return data ? mapOrganization(data) : null;
}

export async function listActiveOrganizations(): Promise<OrganizationPublic[]> {
  const { data, error } = await supabase
    .from("organizations")
    .select("*")
    .eq("is_active", true)
    .order("name");
  if (error) {
    if (error.code === "PGRST205") return [];
    throw error;
  }
  return (data ?? []).map(mapOrganization);
}

export async function listOpportunitiesByOrganization(organizationId: string): Promise<Opportunity[]> {
  const rich = await supabase
    .from("opportunities")
    .select(OPPORTUNITY_SELECT)
    .eq("published", true)
    .eq("organization_id", organizationId)
    .order("published_at", { ascending: false });
  if (!rich.error) return (rich.data ?? []).map(mapOpportunity);

  const plain = await supabase
    .from("opportunities")
    .select("*")
    .eq("published", true)
    .eq("organization_id", organizationId)
    .order("published_at", { ascending: false });
  if (plain.error) {
    if (plain.error.code === "PGRST205" || plain.error.message?.includes("organization_id")) return [];
    throw plain.error;
  }
  return (plain.data ?? []).map(mapOpportunity);
}
