import { getPool, getSql } from "@/lib/db";
import { writeAuditLog, type Json } from "@/lib/ops";
import {
  mapSaveIntent,
  parseFaqDrafts,
  parseIdList,
  parseOpportunityInput,
  toPgTimestamptz,
  unpublishedWorkflow,
  type OpportunitySaveIntent,
  type ParsedOpportunityInput,
} from "@/lib/opportunity-admin";
import type { ContentStatus } from "@/data/opportunities";

export type AdminOpportunityRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  image: string | null;
  category_slug: string;
  country: string | null;
  host_country_id: string | null;
  deadline: string | null;
  deadline_is_rolling: boolean;
  deadline_confidence: string | null;
  deadline_note: string | null;
  source_url: string | null;
  official_url_is_placeholder: boolean;
  needs_verification: boolean;
  is_test_data: boolean;
  funding: string | null;
  funding_amount: string | null;
  funding_type: string;
  funding_details: string | null;
  organizer: string | null;
  organization_id: string | null;
  eligibility: string[] | null;
  benefits: string[] | null;
  documents: string[] | null;
  process: string[] | null;
  overview: string[] | null;
  content_html: string | null;
  eligibility_summary: string | null;
  official_url: string | null;
  application_url: string | null;
  featured: boolean;
  trending: boolean;
  published: boolean;
  is_verified: boolean;
  verified_at: string | null;
  status: ContentStatus;
  published_at: string | null;
  start_date: string | null;
  reading_minutes: number | null;
  seo_title: string | null;
  seo_description: string | null;
  created_at: string | null;
  is_sponsored?: boolean;
  sponsor_name?: string | null;
  sponsor_campaign?: string | null;
  sponsor_starts_at?: string | null;
  sponsor_ends_at?: string | null;
  sponsor_url?: string | null;
  is_affiliate?: boolean;
  affiliate_disclosure?: string | null;
};

export type OpportunityListQuery = {
  q?: string;
  category?: string;
  region?: string;
  country?: string;
  status?: string;
  view?: "all" | "needs_verification";
  sort?: "newest" | "deadline";
  page?: number;
  pageSize?: number;
};

function safeDbError(err: unknown, fallback: string): never {
  const code = (err as { code?: string } | null)?.code;
  if (code === "23505") throw new Error("That slug is already in use.");
  if (code === "23503") throw new Error("A related category, country, or organization is missing.");
  console.error("[admin-opportunities]", err instanceof Error ? err.message : err);
  throw new Error(fallback);
}

type QueryFn = (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

function asIsoDate(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value);
  return text.length >= 10 ? text.slice(0, 10) : text;
}

function asIsoDateTime(value: unknown): string | null {
  return toPgTimestamptz(value);
}

function normalizeOpportunityRow(row: Record<string, unknown>): AdminOpportunityRow {
  return {
    ...(row as unknown as AdminOpportunityRow),
    deadline: asIsoDate(row.deadline),
    start_date: asIsoDate(row.start_date),
    published_at: asIsoDateTime(row.published_at),
    verified_at: asIsoDateTime(row.verified_at),
    created_at: asIsoDateTime(row.created_at),
  };
}

async function withTransaction<T>(fn: (query: QueryFn) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn((text, params) => client.query(text, params));
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore rollback failure */
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function loadAdminOpportunityLookups() {
  const sql = getSql();
  const [categories, countries, regions, levels, fields, organizations] = await Promise.all([
    sql`select slug, label from categories order by label`,
    sql`
      select c.id, c.name, c.slug, c.region_id, r.slug as region_slug, r.name as region_name
      from countries c
      left join regions r on r.id = c.region_id
      order by c.name
    `,
    sql`select id, slug, name from regions order by sort_order, name`,
    sql`select id, name from degree_levels order by sort_order`,
    sql`select id, name from fields_of_study order by name`,
    sql`select id, name from organizations where is_active = true order by name`,
  ]);
  return { categories, countries, regions, levels, fields, organizations };
}

export async function listAdminOpportunities(query: OpportunityListQuery) {
  const sql = getSql();
  const q = (query.q ?? "").trim();
  const category = (query.category ?? "").trim() || null;
  const region = (query.region ?? "").trim() || null;
  const country = (query.country ?? "").trim() || null;
  const status = (query.status ?? "").trim() || null;
  const view = query.view === "needs_verification" ? "needs_verification" : "all";
  const sort = query.sort === "deadline" ? "deadline" : "newest";
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 20, 1), 100);
  const page = Math.max(Number(query.page) || 1, 1);
  const offset = (page - 1) * pageSize;
  const like = q ? `%${q.replace(/[%_]/g, "")}%` : null;

  const countRows = await sql`
    select count(*)::int as n
    from opportunities o
    left join countries c on c.id = o.host_country_id
    left join regions r on r.id = c.region_id
    where (${like}::text is null or o.title ilike ${like} or o.slug ilike ${like})
      and (${category}::text is null or o.category_slug = ${category})
      and (${country}::text is null or o.host_country_id::text = ${country} or c.slug = ${country})
      and (${region}::text is null or r.slug = ${region})
      and (${status}::text is null or o.status::text = ${status})
      and (${view} <> 'needs_verification' or o.needs_verification = true)
  `;
  const total = Number((countRows[0] as { n?: number } | undefined)?.n ?? 0);

  const rows = await sql`
    select o.*
    from opportunities o
    left join countries c on c.id = o.host_country_id
    left join regions r on r.id = c.region_id
    where (${like}::text is null or o.title ilike ${like} or o.slug ilike ${like})
      and (${category}::text is null or o.category_slug = ${category})
      and (${country}::text is null or o.host_country_id::text = ${country} or c.slug = ${country})
      and (${region}::text is null or r.slug = ${region})
      and (${status}::text is null or o.status::text = ${status})
      and (${view} <> 'needs_verification' or o.needs_verification = true)
    order by
      case when ${sort} = 'deadline' then o.deadline end asc nulls last,
      case when ${sort} = 'newest' then coalesce(o.published_at, o.created_at) end desc nulls last,
      o.created_at desc
    limit ${pageSize}::int
    offset ${offset}::int
  `;

  const needsRows = await sql`
    select count(*)::int as n
    from opportunities
    where needs_verification = true
  `;

  return {
    opportunities: (rows as Record<string, unknown>[]).map(normalizeOpportunityRow),
    total,
    page,
    pageSize,
    needsVerificationCount: Number((needsRows[0] as { n?: number } | undefined)?.n ?? 0),
  };
}

export async function loadAdminOpportunityRelations(id: string) {
  const sql = getSql();
  const [levelRows, fieldRows, faqRows] = await Promise.all([
    sql`select level_id from opportunity_levels where opportunity_id = ${id}::uuid`,
    sql`select field_id from opportunity_fields where opportunity_id = ${id}::uuid`,
    sql`
      select question, answer, sort_order
      from opportunity_faqs
      where opportunity_id = ${id}::uuid
      order by sort_order
    `,
  ]);
  return {
    levelIds: (levelRows as Array<{ level_id: string }>).map((r) => r.level_id),
    fieldIds: (fieldRows as Array<{ field_id: string }>).map((r) => r.field_id),
    faqs: (faqRows as Array<{ question: string; answer: string }>).map((f) => ({
      question: f.question,
      answer: f.answer,
    })),
  };
}

async function assertUniqueSlug(slug: string, excludeId?: string) {
  const sql = getSql();
  const rows = excludeId
    ? await sql`select id from opportunities where slug = ${slug} and id <> ${excludeId}::uuid limit 1`
    : await sql`select id from opportunities where slug = ${slug} limit 1`;
  if (rows[0]) throw new Error("That slug is already in use.");
}

async function assertCategoryExists(slug: string) {
  const sql = getSql();
  const rows = await sql`select slug from categories where slug = ${slug} limit 1`;
  if (!rows[0]) throw new Error("Select a valid category.");
}

async function assertCountryExists(id: string | null) {
  if (!id) return null;
  const sql = getSql();
  const rows = await sql`select id, name from countries where id = ${id}::uuid limit 1`;
  if (!rows[0]) throw new Error("Select a valid host country.");
  return String(rows[0].name ?? "");
}

async function assertOrganizationExists(id: string | null) {
  if (!id) return;
  const sql = getSql();
  const rows = await sql`select id from organizations where id = ${id}::uuid limit 1`;
  if (!rows[0]) throw new Error("Select a valid organization.");
}

async function syncJunctions(
  query: QueryFn,
  opportunityId: string,
  levelIds: string[],
  fieldIds: string[],
  faqs: Array<{ question: string; answer: string }>,
  hostCountryId: string | null,
) {
  await query(`delete from opportunity_levels where opportunity_id = $1::uuid`, [opportunityId]);
  await query(`delete from opportunity_fields where opportunity_id = $1::uuid`, [opportunityId]);
  await query(`delete from opportunity_faqs where opportunity_id = $1::uuid`, [opportunityId]);
  await query(`delete from opportunity_countries where opportunity_id = $1::uuid`, [opportunityId]);

  for (const levelId of levelIds) {
    await query(
      `insert into opportunity_levels (opportunity_id, level_id) values ($1::uuid, $2::uuid)`,
      [opportunityId, levelId],
    );
  }
  for (const fieldId of fieldIds) {
    await query(
      `insert into opportunity_fields (opportunity_id, field_id) values ($1::uuid, $2::uuid)`,
      [opportunityId, fieldId],
    );
  }
  for (let i = 0; i < faqs.length; i++) {
    const faq = faqs[i]!;
    await query(
      `insert into opportunity_faqs (opportunity_id, question, answer, sort_order)
       values ($1::uuid, $2, $3, $4)`,
      [opportunityId, faq.question, faq.answer, i],
    );
  }
  if (hostCountryId) {
    await query(
      `insert into opportunity_countries (opportunity_id, country_id) values ($1::uuid, $2::uuid)`,
      [opportunityId, hostCountryId],
    );
  }
}

export async function saveAdminOpportunity(input: {
  actorId: string;
  allowSponsored?: boolean;
  id?: string;
  intent: OpportunitySaveIntent;
  payload: unknown;
  levelIds: unknown;
  fieldIds: unknown;
  faqs: unknown;
}) {
  const parsed = parseOpportunityInput(input.payload);
  if (!input.allowSponsored) {
    if (input.id) {
      const existing = await getSql()`
        select is_sponsored, sponsor_name, sponsor_campaign, sponsor_starts_at, sponsor_ends_at,
               sponsor_url, is_affiliate, affiliate_disclosure
        from opportunities
        where id = ${input.id}::uuid
        limit 1
      `;
      const row = existing[0] as Record<string, unknown> | undefined;
      parsed.is_sponsored = Boolean(row?.is_sponsored);
      parsed.sponsor_name = row?.sponsor_name ? String(row.sponsor_name) : null;
      parsed.sponsor_campaign = row?.sponsor_campaign ? String(row.sponsor_campaign) : null;
      parsed.sponsor_starts_at = row?.sponsor_starts_at ? String(row.sponsor_starts_at).slice(0, 10) : null;
      parsed.sponsor_ends_at = row?.sponsor_ends_at ? String(row.sponsor_ends_at).slice(0, 10) : null;
      parsed.sponsor_url = row?.sponsor_url ? String(row.sponsor_url) : null;
      parsed.is_affiliate = Boolean(row?.is_affiliate);
      parsed.affiliate_disclosure = row?.affiliate_disclosure ? String(row.affiliate_disclosure) : null;
    } else {
      parsed.is_sponsored = false;
      parsed.sponsor_name = null;
      parsed.sponsor_campaign = null;
      parsed.sponsor_starts_at = null;
      parsed.sponsor_ends_at = null;
      parsed.sponsor_url = null;
      parsed.is_affiliate = false;
      parsed.affiliate_disclosure = null;
    }
  }
  const levelIds = parseIdList(input.levelIds);
  const fieldIds = parseIdList(input.fieldIds);
  const faqs = parseFaqDrafts(input.faqs);
  await assertCategoryExists(parsed.category_slug);
  const hostCountryName = await assertCountryExists(parsed.host_country_id);
  await assertOrganizationExists(parsed.organization_id);
  await assertUniqueSlug(parsed.slug, input.id);
  if (hostCountryName && !parsed.country) parsed.country = hostCountryName;

  const sql = getSql();
  let current = {
    published: false,
    status: "draft" as ContentStatus,
    publishedAt: null as string | null,
  };
  if (input.id) {
    const existing = await sql`
      select published, status, published_at
      from opportunities
      where id = ${input.id}::uuid
      limit 1
    `;
    if (!existing[0]) throw new Error("Opportunity not found.");
    current = {
      published: Boolean(existing[0].published),
      status: (existing[0].status as ContentStatus) ?? "draft",
      publishedAt: toPgTimestamptz(existing[0].published_at),
    };
  }

  const workflow = mapSaveIntent(input.intent, current);

  try {
    const opportunityId = await withTransaction(async (query) => {
      let id = input.id;
      if (!id) {
        const inserted = await query(
          `insert into opportunities (
            slug, title, excerpt, image, category_slug, country, host_country_id, organization_id,
            deadline, deadline_is_rolling, start_date, funding, funding_amount, funding_type, funding_details,
            organizer, eligibility, benefits, documents, process, overview, content_html,
            eligibility_summary, official_url, application_url, featured, trending, published,
            is_verified, status, reading_minutes, published_at, seo_title, seo_description,
            source_url, deadline_note, deadline_confidence, needs_verification, verified_at,
            is_sponsored, sponsor_name, sponsor_campaign, sponsor_starts_at, sponsor_ends_at,
            sponsor_url, is_affiliate, affiliate_disclosure
          ) values (
            $1,$2,$3,$4,$5,$6,$7::uuid,$8::uuid,
            $9::date,$10,$11::date,$12,$13,$14::funding_type,$15,
            $16,$17::text[],$18::text[],$19::text[],$20::text[],$21::text[],$22,
            $23,$24,$25,$26,$27,$28,
            $29,$30::content_status,$31,$32::timestamptz,$33,$34,
            $35,$36,$37,$38,$39::timestamptz,
            $40,$41,$42,$43::timestamptz,$44::timestamptz,$45,$46,$47
          ) returning id`,
          valuesForWrite(parsed, workflow),
        );
        id = String(inserted.rows[0].id);
      } else {
        await query(
          `update opportunities set
            slug=$1, title=$2, excerpt=$3, image=$4, category_slug=$5, country=$6,
            host_country_id=$7::uuid, organization_id=$8::uuid, deadline=$9::date,
            deadline_is_rolling=$10, start_date=$11::date, funding=$12, funding_amount=$13,
            funding_type=$14::funding_type, funding_details=$15, organizer=$16,
            eligibility=$17::text[], benefits=$18::text[], documents=$19::text[],
            process=$20::text[], overview=$21::text[], content_html=$22,
            eligibility_summary=$23, official_url=$24, application_url=$25,
            featured=$26, trending=$27, published=$28, is_verified=$29,
            status=$30::content_status, reading_minutes=$31, published_at=$32::timestamptz,
            seo_title=$33, seo_description=$34, source_url=$35, deadline_note=$36,
            deadline_confidence=$37, needs_verification=$38, verified_at=$39::timestamptz,
            is_sponsored=$40, sponsor_name=$41, sponsor_campaign=$42,
            sponsor_starts_at=$43::timestamptz, sponsor_ends_at=$44::timestamptz,
            sponsor_url=$45, is_affiliate=$46, affiliate_disclosure=$47,
            updated_at=now()
          where id=$48::uuid`,
          [...valuesForWrite(parsed, workflow), id],
        );
      }
      await syncJunctions(query, id, levelIds, fieldIds, faqs, parsed.host_country_id);
      return id;
    });

    await writeAuditLog({
      actorId: input.actorId,
      action:
        input.intent === "publish"
          ? "opportunity.publish"
          : input.intent === "draft"
            ? "opportunity.save_draft"
            : input.id
              ? "opportunity.update"
              : "opportunity.create",
      entity: "opportunity",
      entityId: opportunityId,
      diff: { slug: parsed.slug, intent: input.intent, status: workflow.status } as Json,
    });

    return { id: opportunityId, ...workflow };
  } catch (err) {
    if (
      err instanceof Error &&
      /already in use|valid category|valid host country|valid organization|Opportunity not found/i.test(
        err.message,
      )
    ) {
      throw err;
    }
    safeDbError(err, "Could not save opportunity.");
  }
}

function valuesForWrite(
  parsed: ParsedOpportunityInput,
  workflow: { published: boolean; status: ContentStatus; publishedAt: string | null },
) {
  return [
    parsed.slug,
    parsed.title,
    parsed.excerpt,
    parsed.image,
    parsed.category_slug,
    parsed.country,
    parsed.host_country_id,
    parsed.organization_id,
    parsed.deadline,
    parsed.deadline_is_rolling,
    parsed.start_date,
    parsed.funding,
    parsed.funding_amount,
    parsed.funding_type,
    parsed.funding_details,
    parsed.organizer,
    parsed.eligibility,
    parsed.benefits,
    parsed.documents,
    parsed.process,
    parsed.overview,
    parsed.content_html,
    parsed.eligibility_summary,
    parsed.official_url,
    parsed.application_url,
    parsed.featured,
    parsed.trending,
    workflow.published,
    parsed.is_verified,
    workflow.status,
    parsed.reading_minutes,
    toPgTimestamptz(workflow.publishedAt),
    parsed.seo_title,
    parsed.seo_description,
    parsed.source_url,
    parsed.deadline_note,
    parsed.deadline_confidence,
    !parsed.is_verified,
    parsed.is_verified ? new Date().toISOString() : null,
    parsed.is_sponsored,
    parsed.sponsor_name,
    parsed.sponsor_campaign,
    parsed.sponsor_starts_at,
    parsed.sponsor_ends_at,
    parsed.sponsor_url,
    parsed.is_affiliate,
    parsed.affiliate_disclosure,
  ];
}

export async function setAdminOpportunityPublication(input: {
  actorId: string;
  id: string;
  intent: "publish" | "unpublish";
}) {
  const sql = getSql();
  const existing = await sql`
    select id, slug, title, category_slug, published, status, published_at
    from opportunities
    where id = ${input.id}::uuid
    limit 1
  `;
  const row = existing[0] as
    | {
        id: string;
        slug: string;
        title: string;
        category_slug: string;
        published: boolean;
        status: ContentStatus;
        published_at: string | null;
      }
    | undefined;
  if (!row) throw new Error("Opportunity not found.");
  if (!row.title?.trim() || !row.category_slug?.trim() || !row.slug?.trim()) {
    throw new Error("Title, slug, and category are required before publishing.");
  }

  const workflow =
    input.intent === "publish"
      ? mapSaveIntent("publish", {
          published: Boolean(row.published),
          status: row.status,
          publishedAt: toPgTimestamptz(row.published_at),
        })
      : unpublishedWorkflow(toPgTimestamptz(row.published_at));

  try {
    await sql`
      update opportunities set
        published = ${workflow.published},
        status = ${workflow.status}::content_status,
        published_at = ${toPgTimestamptz(workflow.publishedAt)}::timestamptz,
        updated_at = now()
      where id = ${input.id}::uuid
    `;
    await writeAuditLog({
      actorId: input.actorId,
      action: input.intent === "publish" ? "opportunity.publish" : "opportunity.unpublish",
      entity: "opportunity",
      entityId: input.id,
      diff: { slug: row.slug, status: workflow.status } as Json,
    });
    return { ok: true as const, ...workflow };
  } catch (err) {
    safeDbError(err, "Could not update publication status.");
  }
}

export async function deleteAdminOpportunity(actorId: string, id: string) {
  const sql = getSql();
  const existing = await sql`select slug from opportunities where id = ${id}::uuid limit 1`;
  if (!existing[0]) throw new Error("Opportunity not found.");
  try {
    await sql`delete from opportunities where id = ${id}::uuid`;
    await writeAuditLog({
      actorId,
      action: "opportunity.delete",
      entity: "opportunity",
      entityId: id,
      diff: { slug: String(existing[0].slug) } as Json,
    });
    return { ok: true as const };
  } catch (err) {
    safeDbError(err, "Could not delete opportunity.");
  }
}

export async function markAdminOpportunityVerified(input: {
  actorId: string;
  id: string;
  slug: string;
  official_url: string | null;
  deadline: string | null;
  deadline_is_rolling: boolean;
}) {
  const sql = getSql();
  const now = new Date().toISOString();
  await sql`
    update opportunities set
      is_verified = true,
      verified_at = ${now}::timestamptz,
      needs_verification = false,
      deadline_confidence = 'sourced',
      official_url_is_placeholder = false,
      updated_at = now()
    where id = ${input.id}::uuid
  `;
  await writeAuditLog({
    actorId: input.actorId,
    action: "opportunity.mark_verified",
    entity: "opportunity",
    entityId: input.id,
    diff: {
      slug: input.slug,
      official_url: input.official_url,
      deadline: input.deadline,
      deadline_is_rolling: input.deadline_is_rolling,
    } as Json,
  });
  return { ok: true as const };
}

export async function getAdminOpportunityById(id: string) {
  const sql = getSql();
  const rows = await sql`select * from opportunities where id = ${id}::uuid limit 1`;
  const row = rows[0] as Record<string, unknown> | undefined;
  return row ? normalizeOpportunityRow(row) : null;
}
