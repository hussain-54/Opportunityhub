import { getSql } from "@/lib/db";
import { resolveImage } from "./images";
import { isR2MediaRef, resolveStoredMediaUrl } from "@/lib/media-url";
import type { Opportunity, Category, BlogPost, OpportunityFaq } from "@/data/opportunities";
import { BRAND_EDITORS } from "@/lib/brand";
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

export const PUBLIC_PAGE_SIZE = 24;

export type OpportunityQueryOpts = {
  published?: boolean;
  category?: string;
  featured?: boolean;
  trending?: boolean;
  limit?: number;
  offset?: number;
  organizationId?: string;
  slug?: string;
  includeFaqs?: boolean;
  regionSlug?: string;
  countrySlug?: string;
  degreeSlug?: string;
  q?: string;
  fundingType?: string;
  verified?: boolean;
  status?: "all" | "open" | "closed";
  sort?: "newest" | "deadline" | "title";
  closingSoonDays?: number;
};

function likeQuery(value: string | undefined): string | null {
  const trimmed = (value ?? "").trim().replace(/[%_]/g, "");
  return trimmed ? `%${trimmed}%` : null;
}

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
    eligibleCountrySlugs: Array.isArray(r.eligible_countries)
      ? r.eligible_countries.map((row: any) => row?.slug).filter(Boolean)
      : [],
    eligibleRegionSlugs: Array.isArray(r.eligible_countries)
      ? ([...new Set(r.eligible_countries.map((row: any) => row?.region).filter(Boolean))] as string[])
      : [],
    degreeLevels: levels.map((l: any) => l.slug).filter(Boolean),
    degreeLevelLabels: levels.map((l: any) => l.name).filter(Boolean),
    fieldLabels: Array.isArray(r.opportunity_fields)
      ? r.opportunity_fields.map((row: any) => row?.name).filter(Boolean)
      : [],
    startDate: r.start_date ?? undefined,
    faqs,
    publishedAt: r.published_at ?? r.created_at,
    readingMinutes: r.reading_minutes ?? 5,
    saveCount: r.save_count ?? 0,
    isSponsored: Boolean(r.is_sponsored),
    sponsorName: r.sponsor_name ?? undefined,
    isAffiliate: Boolean(r.is_affiliate),
    affiliateDisclosure: r.affiliate_disclosure ?? undefined,
    seoTitle: r.seo_title ?? undefined,
    seoDescription: r.seo_description ?? undefined,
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
    authorId: r.author_id ?? undefined,
    authorSlug: r.author_slug ?? undefined,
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
  const limit = opts?.limit ?? 48;
  const offset = Math.max(opts?.offset ?? 0, 0);
  const regionSlug =
    opts?.regionSlug && opts.regionSlug !== "all" && opts.regionSlug !== "global" ? opts.regionSlug : null;
  const countrySlug = opts?.countrySlug && opts.countrySlug !== "all" ? opts.countrySlug : null;
  const degreeSlug = opts?.degreeSlug && opts.degreeSlug !== "all" ? opts.degreeSlug : null;
  const q = likeQuery(opts?.q);
  const fundingType = opts?.fundingType && opts.fundingType !== "all" ? opts.fundingType : null;
  const verified = opts?.verified ? true : null;
  const status = opts?.status && opts.status !== "all" ? opts.status : null;
  const sort = opts?.sort ?? "newest";
  const closingSoonDays = opts?.closingSoonDays ?? null;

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
        coalesce(
          (
            select json_agg(
              json_build_object('slug', c2.slug, 'region', r2.slug)
            )
            from opportunity_countries oc
            join countries c2 on c2.id = oc.country_id
            left join regions r2 on r2.id = c2.region_id
            where oc.opportunity_id = o.id
          ),
          '[]'::json
        ) as eligible_countries,
        coalesce(
          (
            select json_agg(json_build_object('name', f.name, 'slug', f.slug))
            from opportunity_fields ofi
            join fields_of_study f on f.id = ofi.field_id
            where ofi.opportunity_id = o.id
          ),
          '[]'::json
        ) as opportunity_fields,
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
        and (${fundingType}::text is null or o.funding_type::text = ${fundingType})
        and (${verified}::boolean is null or o.is_verified = true)
        and (
          ${q}::text is null
          or o.title ilike ${q}
          or coalesce(o.excerpt, '') ilike ${q}
          or coalesce(o.organizer, '') ilike ${q}
          or coalesce(o.country, '') ilike ${q}
          or o.category_slug ilike ${q}
        )
        and (
          ${countrySlug}::text is null
          or c.slug = ${countrySlug}
          or exists (
            select 1
            from opportunity_countries oc
            join countries c2 on c2.id = oc.country_id
            where oc.opportunity_id = o.id and c2.slug = ${countrySlug}
          )
        )
        and (
          ${regionSlug}::text is null
          or r.slug = ${regionSlug}
          or exists (
            select 1
            from opportunity_countries oc
            join countries c2 on c2.id = oc.country_id
            join regions r2 on r2.id = c2.region_id
            where oc.opportunity_id = o.id and r2.slug = ${regionSlug}
          )
        )
        and (
          ${degreeSlug}::text is null
          or exists (
            select 1
            from opportunity_levels ol
            join degree_levels dl on dl.id = ol.level_id
            where ol.opportunity_id = o.id and dl.slug = ${degreeSlug}
          )
        )
        and (
          ${status}::text is null
          or (
            ${status} = 'open'
            and (
              coalesce(o.deadline_is_rolling, false) = true
              or o.deadline is null
              or o.deadline >= current_date
            )
          )
          or (
            ${status} = 'closed'
            and coalesce(o.deadline_is_rolling, false) = false
            and o.deadline is not null
            and o.deadline < current_date
          )
        )
        and (
          ${closingSoonDays}::int is null
          or (
            coalesce(o.deadline_is_rolling, false) = false
            and o.deadline is not null
            and o.deadline >= current_date
            and o.deadline <= (current_date + (${closingSoonDays}::int))
          )
        )
        and (
          ${publishedOnly} = false
          or ${slug}::text is not null
          or o.expires_at is null
          or o.expires_at > now()
        )
      order by
        case when ${sort}::text = 'title' then o.title end asc nulls last,
        case when ${sort}::text = 'deadline' then o.deadline end asc nulls last,
        o.published_at desc nulls last
      limit coalesce(${limit}::int, 48)
      offset ${offset}::int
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
      limit coalesce(${limit}::int, 48)
      offset ${offset}::int
    `;
    return plain as any[];
  }
}

export async function listCategories(): Promise<Category[]> {
  const sql = getSql();
  try {
    const rows = await sql`
      select *
      from categories
      where coalesce(archived, false) = false
      order by sort_order asc, label asc
    `;
    return (rows as any[]).map(mapCategory);
  } catch {
    const rows = await sql`
      select *
      from categories
      order by sort_order asc, label asc
    `;
    return (rows as any[]).map(mapCategory);
  }
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const sql = getSql();
  try {
    const rows = await sql`
      select *
      from categories
      where slug = ${slug}
        and coalesce(archived, false) = false
      limit 1
    `;
    const row = (rows as any[])[0];
    return row ? mapCategory(row) : null;
  } catch {
    const rows = await sql`
      select *
      from categories
      where slug = ${slug}
      limit 1
    `;
    const row = (rows as any[])[0];
    return row ? mapCategory(row) : null;
  }
}

export async function listOpportunities(opts?: OpportunityQueryOpts): Promise<Opportunity[]> {
  const rows = await queryOpportunities(opts);
  return Promise.all(rows.map(mapOpportunity));
}

export async function countOpportunities(opts?: OpportunityQueryOpts): Promise<number> {
  const sql = getSql();
  const publishedOnly = opts?.published !== false;
  const category = opts?.category ?? null;
  const featured = opts?.featured ? true : null;
  const trending = opts?.trending ? true : null;
  const organizationId = opts?.organizationId ?? null;
  const regionSlug =
    opts?.regionSlug && opts.regionSlug !== "all" && opts.regionSlug !== "global" ? opts.regionSlug : null;
  const countrySlug = opts?.countrySlug && opts.countrySlug !== "all" ? opts.countrySlug : null;
  const degreeSlug = opts?.degreeSlug && opts.degreeSlug !== "all" ? opts.degreeSlug : null;
  const q = likeQuery(opts?.q);
  const fundingType = opts?.fundingType && opts.fundingType !== "all" ? opts.fundingType : null;
  const verified = opts?.verified ? true : null;
  const status = opts?.status && opts.status !== "all" ? opts.status : null;
  const closingSoonDays = opts?.closingSoonDays ?? null;
  try {
    const rows = await sql`
      select count(*)::int as n
      from opportunities o
      left join countries c on c.id = o.host_country_id
      left join regions r on r.id = c.region_id
      where (${publishedOnly} = false or (o.published = true and o.status = 'published'))
        and (${category}::text is null or o.category_slug = ${category})
        and (${featured}::boolean is null or o.featured = true)
        and (${trending}::boolean is null or o.trending = true)
        and (${organizationId}::uuid is null or o.organization_id = ${organizationId}::uuid)
        and (${fundingType}::text is null or o.funding_type::text = ${fundingType})
        and (${verified}::boolean is null or o.is_verified = true)
        and (
          ${q}::text is null
          or o.title ilike ${q}
          or coalesce(o.excerpt, '') ilike ${q}
          or coalesce(o.organizer, '') ilike ${q}
          or coalesce(o.country, '') ilike ${q}
          or o.category_slug ilike ${q}
        )
        and (
          ${countrySlug}::text is null
          or c.slug = ${countrySlug}
          or exists (
            select 1
            from opportunity_countries oc
            join countries c2 on c2.id = oc.country_id
            where oc.opportunity_id = o.id and c2.slug = ${countrySlug}
          )
        )
        and (
          ${regionSlug}::text is null
          or r.slug = ${regionSlug}
          or exists (
            select 1
            from opportunity_countries oc
            join countries c2 on c2.id = oc.country_id
            join regions r2 on r2.id = c2.region_id
            where oc.opportunity_id = o.id and r2.slug = ${regionSlug}
          )
        )
        and (
          ${degreeSlug}::text is null
          or exists (
            select 1
            from opportunity_levels ol
            join degree_levels dl on dl.id = ol.level_id
            where ol.opportunity_id = o.id and dl.slug = ${degreeSlug}
          )
        )
        and (
          ${status}::text is null
          or (
            ${status} = 'open'
            and (
              coalesce(o.deadline_is_rolling, false) = true
              or o.deadline is null
              or o.deadline >= current_date
            )
          )
          or (
            ${status} = 'closed'
            and coalesce(o.deadline_is_rolling, false) = false
            and o.deadline is not null
            and o.deadline < current_date
          )
        )
        and (
          ${closingSoonDays}::int is null
          or (
            coalesce(o.deadline_is_rolling, false) = false
            and o.deadline is not null
            and o.deadline >= current_date
            and o.deadline <= (current_date + (${closingSoonDays}::int))
          )
        )
        and (
          ${publishedOnly} = false
          or o.expires_at is null
          or o.expires_at > now()
        )
    `;
    return Number(rows[0]?.n ?? 0);
  } catch {
    const rows = await sql`
      select count(*)::int as n
      from opportunities o
      where (${publishedOnly} = false or (o.published = true and o.status = 'published'))
        and (${category}::text is null or o.category_slug = ${category})
    `;
    return Number(rows[0]?.n ?? 0);
  }
}

export async function browsePublicOpportunities(
  search: {
    q?: string;
    category?: string;
    country?: string;
    region?: string;
    level?: string;
    fundingType?: string;
    status?: "all" | "open" | "closed";
    sort?: "newest" | "deadline" | "title";
    verified?: boolean;
    page?: number;
  },
  pageSize = PUBLIC_PAGE_SIZE,
): Promise<{ items: Opportunity[]; total: number; page: number; pageSize: number }> {
  const page = Math.max(Number(search.page) || 1, 1);
  const opts: OpportunityQueryOpts = {
    q: search.q,
    category: search.category && search.category !== "all" ? search.category : undefined,
    countrySlug: search.country,
    regionSlug: search.region,
    degreeSlug: search.level,
    fundingType: search.fundingType,
    status: search.status ?? "open",
    sort: search.sort ?? "newest",
    verified: search.verified,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  };
  const [items, total] = await Promise.all([listOpportunities(opts), countOpportunities(opts)]);
  return { items, total, page, pageSize };
}

export async function listPublishedOpportunityIndex(limit = 500): Promise<
  { slug: string; title: string; excerpt: string; category: string; publishedAt: string }[]
> {
  const sql = getSql();
  try {
    const rows = await sql`
      select slug, title, excerpt, category_slug, published_at
      from opportunities
      where published = true
        and status = 'published'
        and (expires_at is null or expires_at > now())
      order by published_at desc nulls last
      limit ${limit}::int
    `;
    return (rows as any[]).map((row) => ({
      slug: String(row.slug),
      title: String(row.title ?? ""),
      excerpt: String(row.excerpt ?? ""),
      category: String(row.category_slug ?? ""),
      publishedAt: String(row.published_at ?? ""),
    }));
  } catch {
    const rows = await sql`
      select slug, title, excerpt, category_slug, published_at
      from opportunities
      where published = true
      order by published_at desc nulls last
      limit ${limit}::int
    `;
    return (rows as any[]).map((row) => ({
      slug: String(row.slug),
      title: String(row.title ?? ""),
      excerpt: String(row.excerpt ?? ""),
      category: String(row.category_slug ?? ""),
      publishedAt: String(row.published_at ?? ""),
    }));
  }
}

export async function countOpportunitiesByRegion(): Promise<Record<string, number>> {
  const sql = getSql();
  try {
    const rows = await sql`
      select r.slug,
        (
          select count(distinct o.id)::int
          from opportunities o
          left join countries hc on hc.id = o.host_country_id
          where o.published = true
            and o.status = 'published'
            and (o.expires_at is null or o.expires_at > now())
            and (
              r.slug = 'global'
              or hc.region_id = r.id
              or exists (
                select 1
                from opportunity_countries oc
                join countries c2 on c2.id = oc.country_id
                where oc.opportunity_id = o.id and c2.region_id = r.id
              )
            )
        ) as n
      from regions r
    `;
    return Object.fromEntries((rows as { slug: string; n: number }[]).map((row) => [row.slug, Number(row.n ?? 0)]));
  } catch {
    return {};
  }
}

export async function countDistinctOpportunityCountries(): Promise<number> {
  const sql = getSql();
  try {
    const rows = await sql`
      select count(distinct coalesce(c.slug, o.country))::int as n
      from opportunities o
      left join countries c on c.id = o.host_country_id
      where o.published = true
        and o.status = 'published'
        and (o.expires_at is null or o.expires_at > now())
        and coalesce(c.slug, o.country) is not null
    `;
    return Number(rows[0]?.n ?? 0);
  } catch {
    return 0;
  }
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
  return listOpportunities({
    closingSoonDays: 30,
    sort: "deadline",
    limit,
  });
}

/** Newest fully funded listings for the header strip / homepage. */
export async function listLatestFullyFunded(limit = 6): Promise<Opportunity[]> {
  const funded = await listOpportunities({ fundingType: "fully_funded", limit });
  if (funded.length > 0) return funded;
  return listOpportunities({ limit });
}

export async function listOpportunitiesForRegion(
  regionSlug: string,
  opts?: { limit?: number; offset?: number },
): Promise<{
  region: Region | null;
  opportunities: Opportunity[];
  total: number;
}> {
  const regions = await listRegions().catch(() => [] as Region[]);
  const region = regions.find((r) => r.slug === regionSlug) ?? null;
  const query = {
    regionSlug,
    limit: opts?.limit ?? PUBLIC_PAGE_SIZE,
    offset: opts?.offset ?? 0,
  };
  const [opportunities, total] = await Promise.all([
    listOpportunities(query),
    countOpportunities({ regionSlug }),
  ]);
  return { region, opportunities, total };
}

export async function listOpportunitiesForCountry(
  countrySlug: string,
  opts?: { limit?: number; offset?: number },
): Promise<{
  country: Country | null;
  opportunities: Opportunity[];
  total: number;
}> {
  const countries = await listCountries().catch(() => [] as Country[]);
  const country = countries.find((c) => c.slug === countrySlug) ?? null;
  const query = {
    countrySlug,
    limit: opts?.limit ?? PUBLIC_PAGE_SIZE,
    offset: opts?.offset ?? 0,
  };
  const [opportunities, total] = await Promise.all([
    listOpportunities(query),
    countOpportunities({ countrySlug }),
  ]);
  return { country, opportunities, total };
}

export async function listBlogPosts(opts?: {
  published?: boolean;
  limit?: number;
  offset?: number;
  category?: string;
  kind?: "all" | "news" | "guidelines";
}): Promise<BlogPost[]> {
  const sql = getSql();
  const publishedOnly = opts?.published !== false;
  const limit = opts?.limit ?? null;
  const offset = opts?.offset ?? 0;
  const category = opts?.category ?? null;
  try {
    const rows = await sql`
      select bp.*, p.public_slug as author_slug
      from blog_posts bp
      left join profiles p on p.id = bp.author_id
      where (${publishedOnly} = false or (bp.published = true and coalesce(bp.status::text, 'published') = 'published'))
        and (${category}::text is null or lower(bp.category) = lower(${category}))
      order by bp.published_at desc nulls last
      limit coalesce(${limit}::int, 2147483647)
      offset ${offset}
    `;
    const mapped = await Promise.all((rows as any[]).map(mapBlogPost));
    const { isGuidelinePost, isNewsPost } = await import("@/lib/editorial");
    if (opts?.kind === "guidelines") return mapped.filter((post) => isGuidelinePost(post.category));
    if (opts?.kind === "news") return mapped.filter((post) => isNewsPost(post.category));
    return mapped;
  } catch {
    const rows = await sql`
      select *
      from blog_posts
      where (${publishedOnly} = false or published = true)
      order by published_at desc nulls last
      limit coalesce(${limit}::int, 2147483647)
    `;
    const mapped = await Promise.all((rows as any[]).map(mapBlogPost));
    const { isGuidelinePost, isNewsPost } = await import("@/lib/editorial");
    if (opts?.kind === "guidelines") return mapped.filter((post) => isGuidelinePost(post.category));
    if (opts?.kind === "news") return mapped.filter((post) => isNewsPost(post.category));
    return mapped;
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
      select bp.*, p.public_slug as author_slug
      from blog_posts bp
      left join profiles p on p.id = bp.author_id
      where bp.slug = ${slug}
        and (${publishedOnly} = false or (bp.published = true and coalesce(bp.status::text, 'published') = 'published'))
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

export async function listOpportunitiesBySlugs(slugs: string[]): Promise<Opportunity[]> {
  const unique = [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))].slice(0, 100);
  if (unique.length === 0) return [];
  const rows = await Promise.all(unique.map((slug) => getOpportunityBySlug(slug)));
  return rows.filter((row): row is Opportunity => Boolean(row));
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
