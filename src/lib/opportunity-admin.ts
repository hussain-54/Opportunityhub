import { z } from "zod/v3";
import type { ContentStatus, FundingType } from "@/data/opportunities";

export const FUNDING_TYPES = [
  "fully_funded",
  "partially_funded",
  "tuition_only",
  "paid",
  "unpaid",
  "free",
  "self_funded",
  "unspecified",
] as const satisfies readonly FundingType[];

export const CONTENT_STATUSES = [
  "draft",
  "in_review",
  "scheduled",
  "published",
  "archived",
] as const satisfies readonly ContentStatus[];

export type OpportunitySaveIntent = "draft" | "publish" | "save";

export type OpportunityWorkflow = {
  published: boolean;
  status: ContentStatus;
  publishedAt: string | null;
};

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function optionalUrl(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("invalid");
    }
    return trimmed;
  } catch {
    throw new Error("Enter a valid http(s) URL.");
  }
}

function optionalDate(value: string | null | undefined, label: string): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  if (!DATE_RE.test(trimmed) || Number.isNaN(Date.parse(`${trimmed}T00:00:00Z`))) {
    throw new Error(`${label} must be a valid date.`);
  }
  return trimmed;
}

function optionalUuid(value: string | null | undefined, label: string): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  if (!UUID_RE.test(trimmed)) throw new Error(`${label} is invalid.`);
  return trimmed;
}

function cleanLines(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .map((v) => String(v ?? "").trim())
    .filter(Boolean)
    .slice(0, 80);
}

const opportunityInputSchema = z.object({
  slug: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(200),
  excerpt: z.string().max(2000).optional().default(""),
  image: z.string().max(2000).optional().default(""),
  category_slug: z.string().trim().min(1).max(80),
  country: z.string().max(120).optional().default(""),
  host_country_id: z.string().nullable().optional(),
  organization_id: z.string().nullable().optional(),
  deadline: z.string().nullable().optional(),
  deadline_is_rolling: z.boolean().optional().default(false),
  start_date: z.string().nullable().optional(),
  funding: z.string().max(200).optional().default(""),
  funding_amount: z.string().max(120).nullable().optional(),
  funding_type: z.enum(FUNDING_TYPES).optional().default("unspecified"),
  funding_details: z.string().max(4000).nullable().optional(),
  organizer: z.string().max(200).optional().default(""),
  eligibility: z.array(z.string()).optional().default([]),
  benefits: z.array(z.string()).optional().default([]),
  documents: z.array(z.string()).optional().default([]),
  process: z.array(z.string()).optional().default([]),
  overview: z.array(z.string()).optional().default([]),
  content_html: z.string().max(100_000).nullable().optional(),
  eligibility_summary: z.string().max(4000).nullable().optional(),
  official_url: z.string().max(2000).optional().default(""),
  application_url: z.string().max(2000).nullable().optional(),
  source_url: z.string().max(2000).nullable().optional(),
  deadline_note: z.string().max(2000).nullable().optional(),
  deadline_confidence: z
    .enum(["sourced", "conflicting", "estimated", "rolling", "unknown"])
    .nullable()
    .optional(),
  featured: z.boolean().optional().default(false),
  trending: z.boolean().optional().default(false),
  is_verified: z.boolean().optional().default(false),
  reading_minutes: z.number().int().min(1).max(180).optional().default(5),
  seo_title: z.string().max(200).nullable().optional(),
  seo_description: z.string().max(400).nullable().optional(),
  is_sponsored: z.boolean().optional().default(false),
  sponsor_name: z.string().max(200).nullable().optional(),
  sponsor_campaign: z.string().max(200).nullable().optional(),
  sponsor_starts_at: z.string().nullable().optional(),
  sponsor_ends_at: z.string().nullable().optional(),
  sponsor_url: z.string().max(2000).nullable().optional(),
  is_affiliate: z.boolean().optional().default(false),
  affiliate_disclosure: z.string().max(2000).nullable().optional(),
});

export type OpportunityAdminInput = z.infer<typeof opportunityInputSchema>;

export type ParsedOpportunityInput = {
  slug: string;
  title: string;
  excerpt: string;
  image: string;
  category_slug: string;
  country: string;
  host_country_id: string | null;
  organization_id: string | null;
  deadline: string | null;
  deadline_is_rolling: boolean;
  start_date: string | null;
  funding: string;
  funding_amount: string | null;
  funding_type: FundingType;
  funding_details: string | null;
  organizer: string;
  eligibility: string[];
  benefits: string[];
  documents: string[];
  process: string[];
  overview: string[];
  content_html: string | null;
  eligibility_summary: string | null;
  official_url: string;
  application_url: string | null;
  source_url: string | null;
  deadline_note: string | null;
  deadline_confidence: "sourced" | "conflicting" | "estimated" | "rolling" | "unknown";
  featured: boolean;
  trending: boolean;
  is_verified: boolean;
  reading_minutes: number;
  seo_title: string | null;
  seo_description: string | null;
  is_sponsored: boolean;
  sponsor_name: string | null;
  sponsor_campaign: string | null;
  sponsor_starts_at: string | null;
  sponsor_ends_at: string | null;
  sponsor_url: string | null;
  is_affiliate: boolean;
  affiliate_disclosure: string | null;
};

export function parseOpportunityInput(raw: unknown): ParsedOpportunityInput {
  const parsed = opportunityInputSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new Error(first?.message || "Invalid opportunity data.");
  }
  const data = parsed.data;
  if (!SLUG_RE.test(data.slug)) {
    throw new Error("Slug must use lowercase letters, numbers, and hyphens.");
  }
  if (!SLUG_RE.test(data.category_slug)) {
    throw new Error("Category is invalid.");
  }

  const official = (data.official_url ?? "").trim();
  if (official) optionalUrl(official);

  return {
    slug: data.slug,
    title: data.title,
    excerpt: (data.excerpt ?? "").trim(),
    image: (data.image ?? "").trim(),
    category_slug: data.category_slug,
    country: (data.country ?? "").trim(),
    host_country_id: optionalUuid(data.host_country_id, "Host country"),
    organization_id: optionalUuid(data.organization_id, "Organization"),
    deadline: data.deadline_is_rolling ? null : optionalDate(data.deadline, "Deadline"),
    deadline_is_rolling: Boolean(data.deadline_is_rolling),
    start_date: optionalDate(data.start_date, "Opening date"),
    funding: (data.funding ?? "").trim(),
    funding_amount: (data.funding_amount ?? "").trim() || null,
    funding_type: data.funding_type ?? "unspecified",
    funding_details: (data.funding_details ?? "").trim() || null,
    organizer: (data.organizer ?? "").trim(),
    eligibility: cleanLines(data.eligibility),
    benefits: cleanLines(data.benefits),
    documents: cleanLines(data.documents),
    process: cleanLines(data.process),
    overview: cleanLines(data.overview),
    content_html: (data.content_html ?? "").trim() || null,
    eligibility_summary: (data.eligibility_summary ?? "").trim() || null,
    official_url: official,
    application_url: optionalUrl(data.application_url),
    source_url: optionalUrl(data.source_url),
    deadline_note: (data.deadline_note ?? "").trim() || null,
    deadline_confidence: data.deadline_is_rolling
      ? "rolling"
      : (data.deadline_confidence ?? (data.deadline ? "sourced" : "unknown")),
    featured: Boolean(data.featured),
    trending: Boolean(data.trending),
    is_verified: Boolean(data.is_verified),
    reading_minutes: data.reading_minutes ?? 5,
    seo_title: (data.seo_title ?? "").trim() || null,
    seo_description: (data.seo_description ?? "").trim() || null,
    is_sponsored: Boolean(data.is_sponsored),
    sponsor_name: (data.sponsor_name ?? "").trim() || null,
    sponsor_campaign: (data.sponsor_campaign ?? "").trim() || null,
    sponsor_starts_at: optionalDate((data.sponsor_starts_at ?? "").slice(0, 10) || null, "Sponsor start"),
    sponsor_ends_at: optionalDate((data.sponsor_ends_at ?? "").slice(0, 10) || null, "Sponsor end"),
    sponsor_url: optionalUrl(data.sponsor_url),
    is_affiliate: Boolean(data.is_affiliate),
    affiliate_disclosure: (data.affiliate_disclosure ?? "").trim() || null,
  };
}

export function mapSaveIntent(
  intent: OpportunitySaveIntent,
  current: { published: boolean; status: ContentStatus; publishedAt: string | null },
  nowIso = new Date().toISOString(),
): OpportunityWorkflow {
  if (intent === "draft") {
    return { published: false, status: "draft", publishedAt: current.publishedAt };
  }
  if (intent === "publish") {
    return {
      published: true,
      status: "published",
      publishedAt: current.publishedAt ?? nowIso,
    };
  }
  if (current.published && current.status === "published") {
    return {
      published: true,
      status: "published",
      publishedAt: current.publishedAt ?? nowIso,
    };
  }
  if (current.status === "archived") {
    return { published: false, status: "archived", publishedAt: current.publishedAt };
  }
  return {
    published: false,
    status: current.status === "published" ? "draft" : current.status,
    publishedAt: current.publishedAt,
  };
}

export function unpublishedWorkflow(currentPublishedAt: string | null): OpportunityWorkflow {
  return { published: false, status: "archived", publishedAt: currentPublishedAt };
}

/** Convert Neon/JS timestamps into a Postgres-safe ISO timestamptz string. */
export function toPgTimestamptz(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const text = String(value).trim();
  if (!text) return null;
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Invalid published date.");
  }
  return parsed.toISOString();
}

export function isPubliclyVisible(row: {
  published?: boolean | null;
  status?: string | null;
}): boolean {
  return Boolean(row.published) && row.status === "published";
}

export function parseFaqDrafts(raw: unknown): Array<{ question: string; answer: string }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      question: String((item as { question?: unknown })?.question ?? "").trim(),
      answer: String((item as { answer?: unknown })?.answer ?? "").trim(),
    }))
    .filter((item) => item.question && item.answer)
    .slice(0, 40);
}

export function parseIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const ids = raw.map((v) => String(v ?? "").trim()).filter((id) => UUID_RE.test(id));
  return [...new Set(ids)].slice(0, 80);
}
