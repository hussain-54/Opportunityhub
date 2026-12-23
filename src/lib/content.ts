import { getSql } from "@/lib/db";
import { resolveImage } from "./images";
import { isR2MediaRef, resolveStoredMediaUrl } from "@/lib/media-url";
import type { Opportunity, Category, BlogPost, OpportunityFaq } from "@/data/opportunities";
import { BRAND_EDITORS } from "@/lib/brand";
import { daysUntil } from "@/lib/format";
import { isFullyFunded } from "@/lib/listing-display";
import { listCountries, listRegions, type Country, type Region } from "@/lib/taxonomy";
import { sanitizeHtml } from "@/lib/sanitize-html";

async function resolveContentImage(raw: string | null | undefined, slug?: string): Promise<string> {
  if (isR2MediaRef(raw)) {
    try {
      const signed = await resolveStoredMediaUrl(raw);
      return resolveImage(signed, slug);
    } catch {
      return resolveImage(null, slug);
    }
  }
  return resolveImage(raw, slug);
}

/** Server-only content queries via Neon. */

type OpportunityQueryOpts = {
  published?: boolean;
  category?: string;
  featured?: boolean;
  trending?: boolean;
  limit?: number;
  organizationId?: string;
  slug?: string;
  includeFaqs?: boolean;
};

function isMissingRelation(err: unknown): boolean {
  const e = err as { code?: string; message?: string };
  return e?.code === "42P01" || /relation .* does not exist/i.test(e?.message ?? "");
}

async function mapOpportunity(r: any): Promise<Opportunity> {
  const levels = Array.isArray(r.opportunity_levels)
    ? r.opportunity_levels.map((row: any) => row?.degree_levels).filter(Boolean)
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
  const image = await resolveContentImage(r.image, r.slug);

  return {
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt ?? "",
    image,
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

async function resolveBlogHtml(html: string | null | undefined): Promise<string> {
  if (!html) return "";
  const matches = [...html.matchAll(/src=["'](r2:[^"']+)["']/gi)];
  let next = sanitizeHtml(html);
  for (const match of matches) {
    const signed = await resolveContentImage(match[1]);
    if (signed) next = next.replaceAll(match[1], signed);
  }
  return next;
}

async function mapBlogPost(r: any): Promise<BlogPost> {
  const og = r.og_image || r.image;
  return {
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt ?? "",
    category: r.category ?? "Editorial",
    author: r.author ?? BRAND_EDITORS,
    publishedAt: r.published_at ?? r.created_at,
    readingMinutes: r.reading_minutes ?? 5,
    image: await resolveContentImage(r.image),
    body: r.body ?? [],
    contentHtml: await resolveBlogHtml(r.content_html),
    tags: Array.isArray(r.tags) ? r.tags : [],
    seoTitle: r.seo_title ?? undefined,
    seoDescription: r.seo_description ?? undefined,
    canonicalUrl: r.canonical_url ?? undefined,
    ogImage: og ? await resolveContentImage(og) : undefined,
    imageAlt: r.image_alt ?? r.title,
  };
}

async function queryOpportunities(opts?: OpportunityQueryOpts): Promise<any[]> {
  const sql = getSql();
  const publishedOnly = opts?.published !== false;
  const category = opts?.category ?? null;
  const featured = opts?.featured ? true : null;
  const trending = opts?.trending ? true : null;
  const organizationId = opts?.organizationId ?? null;
  const slug = opts?.slug ?? null;
  const includeFaqs = opts?.includeFaqs === true;
  const limit = opts?.limit ?? null;

  try {
    const rows = await sql`
      select
        o.*,
        case
          when c.id is not null then json_build_object(
            'name', c.name,
            'slug', c.slug,
            'iso2', c.iso2,
            'region_id', c.region_id,
            'regions', case
              when r.id is not null then json_build_object('slug', r.slug)
              else null
            end
          )
          else null
        end as countries,
        case
          when org.id is not null then json_build_object(
            'id', org.id,
            'name', org.name,
            'slug', org.slug,
            'logo_url', org.logo_url
          )
          else null
        end as organizations,
        coalesce(
          (
            select json_agg(
              json_build_object(
                'degree_levels', json_build_object('slug', dl.slug, 'name', dl.name)
              )
            )
            from opportunity_levels ol
            join degree_levels dl on dl.id = ol.level_id
            where ol.opportunity_id = o.id
          ),
          '[]'::json
        ) as opportunity_levels,
        case
          when ${includeFaqs} then coalesce(
            (
              select json_agg(
                json_build_object(
                  'question', f.question,
                  'answer', f.answer,
                  'sort_order', f.sort_order
                )
                order by f.sort_order
              )
              from opportunity_faqs f
              where f.opportunity_id = o.id
            ),
            '[]'::json
          )
          else null
        end as opportunity_faqs
      from opportunities o
      left join countries c on c.id = o.host_country_id
      left join regions r on r.id = c.region_id
      left join organizations org on org.id = o.organization_id
      where (${publishedOnly} = false or (o.published = true and o.status = 'published'))
        and (${category}::text is null or o.category_slug = ${category})
        and (${featured}::boolean is null or o.featured = true)
        and (${trending}::boolean is null or o.trending = true)
        and (${organizationId}::uuid is null or o.organization_id = ${organizationId}::uuid)
        and (${slug}::text is null or o.slug = ${slug})
      order by o.published_at desc nulls last
      limit coalesce(${limit}::int, 2147483647)
    `;
    return rows as any[];
  } catch (err) {
    // Fallback when Phase 2 joins are not available yet
    const plain = await sql`
      select *
      from opportunities o
      where (${publishedOnly} = false or (o.published = true and o.status = 'published'))
        and (${category}::text is null or o.category_slug = ${category})
        and (${featured}::boolean is null or o.featured = true)
        and (${trending}::boolean is null or o.trending = true)
        and (${organizationId}::uuid is null or o.organization_id = ${organizationId}::uuid)
        and (${slug}::text is null or o.slug = ${slug})
      order by o.published_at desc nulls last
      limit coalesce(${limit}::int, 2147483647)
    `;
    return plain as any[];
  }
}

export async function listCategories(): Promise<Category[]> {
  const sql = getSql();
  const rows = await sql`
    select *
    from categories
    order by sort_order asc, label asc
  `;
  return (rows as any[]).map(mapCategory);
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const sql = getSql();
  const rows = await sql`
    select *
    from categories
    where slug = ${slug}
    limit 1
  `;
  const row = (rows as any[])[0];
  return row ? mapCategory(row) : null;
}

export async function listOpportunities(opts?: {
  published?: boolean;
  category?: string;
  featured?: boolean;
  trending?: boolean;
  limit?: number;
}): Promise<Opportunity[]> {
  const rows = await queryOpportunities(opts);
  return Promise.all(rows.map(mapOpportunity));
}

export async function getOpportunityBySlug(
  slug: string,
  opts?: { published?: boolean },
): Promise<Opportunity | null> {
  const rows = await queryOpportunities({
    slug,
    published: opts?.published,
    includeFaqs: true,
    limit: 1,
  });
  const row = rows[0];
  return row ? mapOpportunity(row) : null;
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

export async function listBlogPosts(opts?: {
  published?: boolean;
  limit?: number;
  offset?: number;
  category?: string;
}): Promise<BlogPost[]> {
  const sql = getSql();
  const publishedOnly = opts?.published !== false;
  const limit = opts?.limit ?? null;
  const offset = opts?.offset ?? 0;
  const category = opts?.category ?? null;
  try {
    const rows = await sql`
      select *
      from blog_posts
      where (${publishedOnly} = false or (published = true and coalesce(status::text, 'published') = 'published'))
        and (${category}::text is null or lower(category) = lower(${category}))
      order by published_at desc nulls last
      limit coalesce(${limit}::int, 2147483647)
      offset ${offset}
    `;
    return Promise.all((rows as any[]).map(mapBlogPost));
  } catch {
    const rows = await sql`
      select *
      from blog_posts
      where (${publishedOnly} = false or published = true)
      order by published_at desc nulls last
      limit coalesce(${limit}::int, 2147483647)
    `;
    return Promise.all((rows as any[]).map(mapBlogPost));
  }
}

export async function listBlogCategories(): Promise<string[]> {
  const sql = getSql();
  try {
    const rows = await sql`
      select distinct category
      from blog_posts
      where published = true
        and coalesce(status::text, 'published') = 'published'
        and category is not null
      order by category
    `;
    return (rows as { category: string }[]).map((r) => r.category).filter(Boolean);
  } catch {
    return [];
  }
}

export async function getBlogPostBySlug(
  slug: string,
  opts?: { published?: boolean },
): Promise<BlogPost | null> {
  const sql = getSql();
  const publishedOnly = opts?.published !== false;
  let rows: any[];
  try {
    rows = await sql`
      select *
      from blog_posts
      where slug = ${slug}
        and (${publishedOnly} = false or (published = true and coalesce(status::text, 'published') = 'published'))
      limit 1
    `;
  } catch {
    rows = await sql`
      select *
      from blog_posts
      where slug = ${slug}
        and (${publishedOnly} = false or published = true)
      limit 1
    `;
  }
  const row = (rows as any[])[0];
  return row ? mapBlogPost(row) : null;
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
  const sql = getSql();
  try {
    const rows = await sql`
      select *
      from organizations
      where slug = ${slug}
        and is_active = true
      limit 1
    `;
    const row = (rows as any[])[0];
    return row ? mapOrganization(row) : null;
  } catch (err) {
    if (isMissingRelation(err)) return null;
    throw err;
  }
}

export async function listActiveOrganizations(): Promise<OrganizationPublic[]> {
  const sql = getSql();
  try {
    const rows = await sql`
      select *
      from organizations
      where is_active = true
      order by name asc
    `;
    return (rows as any[]).map(mapOrganization);
  } catch (err) {
    if (isMissingRelation(err)) return [];
    throw err;
  }
}

export async function listOpportunitiesByOrganization(
  organizationId: string,
): Promise<Opportunity[]> {
  try {
    const rows = await queryOpportunities({
      published: true,
      organizationId,
    });
    return Promise.all(rows.map(mapOpportunity));
  } catch (err) {
    if (
      isMissingRelation(err) ||
      /organization_id/i.test((err as { message?: string })?.message ?? "")
    ) {
      return [];
    }
    throw err;
  }
}
