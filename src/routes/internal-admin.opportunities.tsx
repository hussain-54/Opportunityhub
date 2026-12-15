import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ExternalLink, Pencil, Trash2, Plus, BadgeCheck } from "lucide-react";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { RichTextEditor, htmlToParagraphs } from "@/components/admin/RichTextEditor";
import {
  AdminArea,
  AdminLabel,
  AdminModal,
  AdminSelect,
  AdminText,
  AdminToggle,
} from "@/components/admin/AdminFields";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";
import { parseLines, slugify } from "@/lib/admin-utils";
import { fundingTypeLabel } from "@/lib/funding";
import { writeAuditLog, type Json } from "@/lib/ops";
import { useAdminSaveHotkey } from "@/hooks/use-admin-save-hotkey";
import { useUnsavedWarning } from "@/hooks/use-unsaved-warning";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";
import { isAdminRole } from "@/lib/roles";
import type { ContentStatus, FundingType } from "@/data/opportunities";

export const Route = createFileRoute("/internal-admin/opportunities")({
  component: AdminOpportunities,
});

type DeadlineConfidence = "sourced" | "conflicting" | "estimated" | "rolling" | "unknown";

interface Row {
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
  deadline_confidence: DeadlineConfidence | null;
  deadline_note: string | null;
  source_url: string | null;
  official_url_is_placeholder: boolean;
  needs_verification: boolean;
  is_test_data: boolean;
  funding: string | null;
  funding_amount: string | null;
  funding_type: FundingType;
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
  reading_minutes: number | null;
  seo_title: string | null;
  seo_description: string | null;
}

interface CatRow {
  slug: string;
  label: string;
}
interface CountryOpt {
  id: string;
  name: string;
}
interface LevelOpt {
  id: string;
  name: string;
}
interface FieldOpt {
  id: string;
  name: string;
}
interface OrgOpt {
  id: string;
  name: string;
}
interface FaqDraft {
  question: string;
  answer: string;
}

type OpportunityPayload = {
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
  featured: boolean;
  trending: boolean;
  published: boolean;
  is_verified: boolean;
  status: ContentStatus;
  reading_minutes: number;
  published_at: string;
  seo_title: string | null;
  seo_description: string | null;
};

const FUNDING_TYPES: FundingType[] = [
  "fully_funded",
  "partially_funded",
  "paid",
  "free",
  "self_funded",
  "unspecified",
];
const STATUSES: ContentStatus[] = ["draft", "in_review", "scheduled", "published", "archived"];

async function assertAdmin() {
  const session = await getSessionFromRequest();
  if (!session || !isAdminRole(session.role)) throw new Error("Unauthorized");
  return session;
}

async function syncJunctionsSql(
  opportunityId: string,
  levelIds: string[],
  fieldIds: string[],
  faqs: FaqDraft[],
) {
  const sql = getSql();
  await sql`delete from opportunity_levels where opportunity_id = ${opportunityId}::uuid`;
  await sql`delete from opportunity_fields where opportunity_id = ${opportunityId}::uuid`;
  await sql`delete from opportunity_faqs where opportunity_id = ${opportunityId}::uuid`;

  for (const levelId of levelIds) {
    await sql`
      insert into opportunity_levels (opportunity_id, level_id)
      values (${opportunityId}::uuid, ${levelId}::uuid)
    `;
  }
  for (const fieldId of fieldIds) {
    await sql`
      insert into opportunity_fields (opportunity_id, field_id)
      values (${opportunityId}::uuid, ${fieldId}::uuid)
    `;
  }
  const cleanFaqs = faqs.filter((f) => f.question.trim() && f.answer.trim());
  for (let i = 0; i < cleanFaqs.length; i++) {
    const f = cleanFaqs[i];
    await sql`
      insert into opportunity_faqs (opportunity_id, question, answer, sort_order)
      values (${opportunityId}::uuid, ${f.question}, ${f.answer}, ${i})
    `;
  }
}

const loadOpportunitiesPage = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const [opportunities, categories, countries, levels, fields, organizations] = await Promise.all([
    sql`select * from opportunities order by published_at desc nulls last`,
    sql`select slug, label from categories order by label`,
    sql`select id, name from countries order by name`,
    sql`select id, name from degree_levels order by sort_order`,
    sql`select id, name from fields_of_study order by name`,
    sql`select id, name from organizations where is_active = true order by name`,
  ]);
  return {
    opportunities: opportunities as Row[],
    categories: categories as CatRow[],
    countries: countries as CountryOpt[],
    levels: levels as LevelOpt[],
    fields: fields as FieldOpt[],
    organizations: organizations as OrgOpt[],
  };
});

const loadOpportunityRelations = createServerFn({ method: "GET" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await assertAdmin();
    const sql = getSql();
    const [levelRows, fieldRows, faqRows] = await Promise.all([
      sql`select level_id from opportunity_levels where opportunity_id = ${data.id}::uuid`,
      sql`select field_id from opportunity_fields where opportunity_id = ${data.id}::uuid`,
      sql`
        select question, answer, sort_order
        from opportunity_faqs
        where opportunity_id = ${data.id}::uuid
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
  });

const deleteOpportunity = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await assertAdmin();
    const sql = getSql();
    await sql`delete from opportunities where id = ${data.id}::uuid`;
    return { ok: true as const };
  });

const markOpportunityVerified = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id: string;
      slug: string;
      official_url: string | null;
      deadline: string | null;
      deadline_is_rolling: boolean;
    }) => data,
  )
  .handler(async ({ data }) => {
    const session = await assertAdmin();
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
      where id = ${data.id}::uuid
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "opportunity.mark_verified",
      entity: "opportunity",
      entityId: data.id,
      diff: {
        slug: data.slug,
        official_url: data.official_url,
        deadline: data.deadline,
        deadline_is_rolling: data.deadline_is_rolling,
      } as Json,
    });
    return { ok: true as const };
  });

const saveOpportunity = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id?: string;
      payload: OpportunityPayload;
      levelIds: string[];
      fieldIds: string[];
      faqs: FaqDraft[];
    }) => data,
  )
  .handler(async ({ data }) => {
    await assertAdmin();
    const sql = getSql();
    const p = data.payload;
    let opportunityId = data.id;

    if (!opportunityId) {
      const rows = await sql`
        insert into opportunities (
          slug, title, excerpt, image, category_slug, country, host_country_id, organization_id,
          deadline, deadline_is_rolling, funding, funding_amount, funding_type, funding_details,
          organizer, eligibility, benefits, documents, process, overview, content_html,
          eligibility_summary, official_url, application_url, featured, trending, published,
          is_verified, status, reading_minutes, published_at, seo_title, seo_description
        ) values (
          ${p.slug}, ${p.title}, ${p.excerpt}, ${p.image}, ${p.category_slug}, ${p.country},
          ${p.host_country_id}::uuid, ${p.organization_id}::uuid,
          ${p.deadline}, ${p.deadline_is_rolling}, ${p.funding}, ${p.funding_amount},
          ${p.funding_type}::funding_type, ${p.funding_details}, ${p.organizer},
          ${p.eligibility}, ${p.benefits}, ${p.documents}, ${p.process}, ${p.overview},
          ${p.content_html}, ${p.eligibility_summary}, ${p.official_url}, ${p.application_url},
          ${p.featured}, ${p.trending}, ${p.published}, ${p.is_verified},
          ${p.status}::content_status, ${p.reading_minutes}, ${p.published_at}::timestamptz,
          ${p.seo_title}, ${p.seo_description}
        )
        returning id
      `;
      opportunityId = String(rows[0].id);
    } else {
      await sql`
        update opportunities set
          slug = ${p.slug},
          title = ${p.title},
          excerpt = ${p.excerpt},
          image = ${p.image},
          category_slug = ${p.category_slug},
          country = ${p.country},
          host_country_id = ${p.host_country_id}::uuid,
          organization_id = ${p.organization_id}::uuid,
          deadline = ${p.deadline},
          deadline_is_rolling = ${p.deadline_is_rolling},
          funding = ${p.funding},
          funding_amount = ${p.funding_amount},
          funding_type = ${p.funding_type}::funding_type,
          funding_details = ${p.funding_details},
          organizer = ${p.organizer},
          eligibility = ${p.eligibility},
          benefits = ${p.benefits},
          documents = ${p.documents},
          process = ${p.process},
          overview = ${p.overview},
          content_html = ${p.content_html},
          eligibility_summary = ${p.eligibility_summary},
          official_url = ${p.official_url},
          application_url = ${p.application_url},
          featured = ${p.featured},
          trending = ${p.trending},
          published = ${p.published},
          is_verified = ${p.is_verified},
          status = ${p.status}::content_status,
          reading_minutes = ${p.reading_minutes},
          published_at = ${p.published_at}::timestamptz,
          seo_title = ${p.seo_title},
          seo_description = ${p.seo_description},
          updated_at = now()
        where id = ${opportunityId}::uuid
      `;
    }

    await syncJunctionsSql(opportunityId!, data.levelIds, data.fieldIds, data.faqs);
    return { id: opportunityId! };
  });

const empty = (): Partial<Row> & { levelIds?: string[]; fieldIds?: string[]; faqs?: FaqDraft[] } => ({
  slug: "",
  title: "",
  excerpt: "",
  image: "",
  category_slug: "",
  country: "",
  host_country_id: null,
  deadline: "",
  deadline_is_rolling: false,
  funding: "",
  funding_amount: "",
  funding_type: "unspecified",
  funding_details: "",
  organizer: "",
  organization_id: null,
  eligibility: [],
  benefits: [],
  documents: [],
  process: [],
  overview: [],
  content_html: "",
  eligibility_summary: "",
  official_url: "",
  application_url: "",
  featured: false,
  trending: false,
  published: false,
  is_verified: false,
  status: "draft",
  reading_minutes: 5,
  seo_title: "",
  seo_description: "",
  levelIds: [],
  fieldIds: [],
  faqs: [],
});

type ListView = "all" | "needs_verification";

function AdminOpportunities() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [cats, setCats] = useState<CatRow[]>([]);
  const [countries, setCountries] = useState<CountryOpt[]>([]);
  const [levels, setLevels] = useState<LevelOpt[]>([]);
  const [fields, setFields] = useState<FieldOpt[]>([]);
  const [orgs, setOrgs] = useState<OrgOpt[]>([]);
  const [editing, setEditing] = useState<ReturnType<typeof empty> | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ListView>("all");
  const [markingId, setMarkingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await loadOpportunitiesPage();
      setRows(data.opportunities ?? []);
      setCats(data.categories ?? []);
      setCountries(data.countries ?? []);
      setLevels(data.levels ?? []);
      setFields(data.fields ?? []);
      setOrgs(data.organizations ?? []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load opportunities.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const onNew = () => setEditing(empty());
    window.addEventListener("admin:new-opportunity", onNew);
    return () => window.removeEventListener("admin:new-opportunity", onNew);
  }, []);

  const visibleRows = useMemo(() => {
    if (view !== "needs_verification") return rows;
    return [...rows]
      .filter((r) => r.needs_verification)
      .sort((a, b) => {
        const da = a.deadline_is_rolling
          ? Number.POSITIVE_INFINITY
          : a.deadline
            ? new Date(a.deadline).getTime()
            : Number.POSITIVE_INFINITY;
        const db = b.deadline_is_rolling
          ? Number.POSITIVE_INFINITY
          : b.deadline
            ? new Date(b.deadline).getTime()
            : Number.POSITIVE_INFINITY;
        return da - db;
      });
  }, [rows, view]);

  const needsCount = useMemo(() => rows.filter((r) => r.needs_verification).length, [rows]);

  async function openEdit(row: Row) {
    try {
      const rel = await loadOpportunityRelations({ data: { id: row.id } });
      setEditing({
        ...row,
        levelIds: rel.levelIds,
        fieldIds: rel.fieldIds,
        faqs: rel.faqs,
        content_html:
          row.content_html ||
          (row.overview?.length ? row.overview.map((p) => `<p>${p}</p>`).join("") : ""),
      });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load opportunity.");
    }
  }

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this opportunity?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    try {
      await deleteOpportunity({ data: { id } });
      toast.success("Deleted.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function markVerified(row: Row) {
    if (row.official_url_is_placeholder) {
      toast.error("Replace the placeholder official URL before marking verified.");
      return;
    }
    if (!row.official_url?.trim()) {
      toast.error("Official URL is required before verifying.");
      return;
    }
    if (!row.deadline_is_rolling && !row.deadline?.trim()) {
      toast.error("Confirm a deadline or mark the listing as rolling before verifying.");
      return;
    }
    const ok = await confirmDanger({
      title: "Mark as verified?",
      description: `Confirm that ${row.title} has a real official URL and a confirmed deadline (or rolling window).`,
    });
    if (!ok) return;
    setMarkingId(row.id);
    try {
      await markOpportunityVerified({
        data: {
          id: row.id,
          slug: row.slug,
          official_url: row.official_url,
          deadline: row.deadline,
          deadline_is_rolling: row.deadline_is_rolling,
        },
      });
      toast.success("Marked verified.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-navy">Opportunities</h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-rule bg-paper p-1">
            <button
              type="button"
              onClick={() => setView("all")}
              className={`rounded-lg px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest ${
                view === "all" ? "bg-navy text-white" : "text-ink-muted hover:text-navy"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setView("needs_verification")}
              className={`rounded-lg px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest ${
                view === "needs_verification" ? "bg-navy text-white" : "text-ink-muted hover:text-navy"
              }`}
            >
              Needs verification ({needsCount})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setEditing(empty())}
            className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-bridge"
          >
            <Plus className="h-3 w-3" /> New
          </button>
        </div>
      </div>

      {loading ? (
        <AdminListSkeleton />
      ) : (
        <div className="overflow-x-auto border border-rule bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">Title</th>
                <th className="p-3">Deadline</th>
                <th className="p-3">Confidence</th>
                <th className="p-3">Flags</th>
                <th className="p-3">Links</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3">
                    <div className="font-display font-bold text-navy">{r.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] uppercase text-ink-muted">
                      {r.category_slug}
                    </div>
                  </td>
                  <td className="p-3 text-ink-muted">
                    {r.deadline_is_rolling ? "Rolling" : (r.deadline ?? "—")}
                  </td>
                  <td className="p-3 font-mono text-[10px] uppercase text-ink-muted">
                    {r.deadline_confidence ?? "unknown"}
                  </td>
                  <td className="p-3 font-mono text-[10px] uppercase">
                    {r.needs_verification && <span className="text-amber-700">Needs check</span>}
                    {r.official_url_is_placeholder && (
                      <span className="ml-2 text-danger">Placeholder URL</span>
                    )}
                    {r.is_verified && <span className="ml-2 text-success">Verified</span>}
                    {r.is_test_data && <span className="ml-2 text-ink-muted">Test</span>}
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {r.official_url ? (
                        <a
                          href={r.official_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-widest text-bridge hover:underline"
                        >
                          Official <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                      {r.source_url ? (
                        <a
                          href={r.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted hover:underline"
                        >
                          Source <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                  </td>
                  <td className="whitespace-nowrap p-3 text-right">
                    {r.needs_verification && (
                      <button
                        type="button"
                        disabled={markingId === r.id}
                        onClick={() => markVerified(r)}
                        className="mr-1 inline-flex items-center gap-1 rounded-lg border border-rule px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:border-navy disabled:opacity-50"
                      >
                        <BadgeCheck className="h-3 w-3" />
                        {markingId === r.id ? "…" : "Mark verified"}
                      </button>
                    )}
                    <button type="button" onClick={() => openEdit(r)} className="p-2 text-navy hover:text-bridge">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => onDelete(r.id)} className="p-2 text-danger hover:opacity-70">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-ink-muted">
                    {view === "needs_verification"
                      ? "Nothing needs verification."
                      : "No opportunities yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <OpportunityEditor
          value={editing}
          categories={cats}
          countries={countries}
          levels={levels}
          fields={fields}
          organizations={orgs}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
          onSoftSaved={(next) => {
            setEditing(next);
          }}
        />
      )}
    </div>
  );
}

function OpportunityEditor({
  value,
  categories,
  countries,
  levels,
  fields,
  organizations,
  onClose,
  onSaved,
  onSoftSaved,
}: {
  value: ReturnType<typeof empty>;
  categories: CatRow[];
  countries: CountryOpt[];
  levels: LevelOpt[];
  fields: FieldOpt[];
  organizations: OrgOpt[];
  onClose: () => void;
  onSaved: () => void;
  onSoftSaved: (next: ReturnType<typeof empty>) => void;
}) {
  const confirmDanger = useConfirmDanger();
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [autosaveLabel, setAutosaveLabel] = useState("");
  const vRef = useRef(v);
  vRef.current = v;
  const isNew = !v.id;
  useUnsavedWarning(dirty);

  function patch(p: Partial<typeof v>) {
    setDirty(true);
    setV((prev) => ({ ...prev, ...p }));
  }

  function toggleId(list: string[] | undefined, id: string) {
    const cur = list ?? [];
    return cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  }

  async function persist(opts?: { quiet?: boolean; close?: boolean }) {
    const current = vRef.current;
    if (!current.title || !current.category_slug) {
      if (!opts?.quiet) toast.error("Title and category are required.");
      return false;
    }
    if (!opts?.quiet) setBusy(true);

    const slug = current.slug || slugify(current.title!);
    const contentHtml = current.content_html || "";
    const overviewFromHtml = htmlToParagraphs(contentHtml);
    const status = (current.status ?? "draft") as ContentStatus;
    const published = status === "published" || !!current.published;
    const hostCountry = countries.find((c) => c.id === current.host_country_id);
    const org = organizations.find((o) => o.id === current.organization_id);

    const payload: OpportunityPayload = {
      slug,
      title: current.title!,
      excerpt: current.excerpt || "",
      image: current.image || "",
      category_slug: current.category_slug!,
      country: hostCountry?.name || current.country || "",
      host_country_id: current.host_country_id || null,
      organization_id: current.organization_id || null,
      deadline: current.deadline_is_rolling ? null : current.deadline || null,
      deadline_is_rolling: !!current.deadline_is_rolling,
      funding: current.funding || fundingTypeLabel(current.funding_type),
      funding_amount: current.funding_amount || null,
      funding_type: (current.funding_type || "unspecified") as FundingType,
      funding_details: current.funding_details || null,
      organizer: org?.name || current.organizer || "",
      eligibility: current.eligibility ?? [],
      benefits: current.benefits ?? [],
      documents: current.documents ?? [],
      process: current.process ?? [],
      overview: overviewFromHtml.length ? overviewFromHtml : (current.overview ?? []),
      content_html: contentHtml || null,
      eligibility_summary: current.eligibility_summary || null,
      official_url: current.official_url || "",
      application_url: current.application_url || null,
      featured: !!current.featured,
      trending: !!current.trending,
      published,
      is_verified: !!current.is_verified,
      status: published ? ("published" as ContentStatus) : status,
      reading_minutes: Number(current.reading_minutes) || 5,
      published_at: current.published_at ?? new Date().toISOString(),
      seo_title: current.seo_title || null,
      seo_description: current.seo_description || null,
    };

    try {
      const result = await saveOpportunity({
        data: {
          id: current.id,
          payload,
          levelIds: current.levelIds ?? [],
          fieldIds: current.fieldIds ?? [],
          faqs: current.faqs ?? [],
        },
      });
      const opportunityId = result.id;
      if (!current.id) {
        if (!opts?.quiet) toast.success("Opportunity created.");
      } else if (!opts?.quiet) {
        toast.success("Saved.");
      }

      const next = { ...current, ...payload, id: opportunityId };
      setV(next);
      setDirty(false);
      setAutosaveLabel(`Saved ${new Date().toLocaleTimeString()}`);
      if (opts?.close) onSaved();
      else onSoftSaved(next);
      return true;
    } catch (err: any) {
      if (!opts?.quiet) toast.error(err?.message ?? "Save failed.");
      else setAutosaveLabel("Autosave failed");
      return false;
    } finally {
      if (!opts?.quiet) setBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await persist({ close: true });
  }

  const persistRef = useRef(persist);
  persistRef.current = persist;
  const onHotSave = useCallback(() => {
    void persistRef.current({ close: false });
  }, []);
  useAdminSaveHotkey(onHotSave);

  useEffect(() => {
    const status = (v.status ?? "draft") as ContentStatus;
    const draftLike = status === "draft" || status === "in_review" || (!v.published && status !== "published");
    if (!draftLike) return;
    const timer = window.setInterval(() => {
      if (!dirty || busy) return;
      if (!vRef.current.title || !vRef.current.category_slug) return;
      void persist({ quiet: true });
    }, 30_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, busy, v.status, v.published]);

  async function requestClose() {
    if (dirty) {
      const ok = await confirmDanger({
        title: "Discard unsaved changes?",
        description: "Your edits will be lost if you close now.",
        confirmLabel: "Discard",
      });
      if (!ok) return;
    }
    onClose();
  }

  return (
    <AdminModal title={isNew ? "New opportunity" : "Edit opportunity"} onClose={requestClose} wide>
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            {dirty ? "Unsaved changes" : "All changes saved"}
            {autosaveLabel ? ` · ${autosaveLabel}` : ""}
          </span>
          <span className="font-mono uppercase tracking-widest">
            Ctrl+S save · drafts autosave every 30s
          </span>
        </div>
        <AdminText
          label="Title"
          value={v.title ?? ""}
          onChange={(t) => patch({ title: t, slug: v.slug || slugify(t) })}
          required
        />
        <AdminText label="Slug (URL)" value={v.slug ?? ""} onChange={(t) => patch({ slug: slugify(t) })} required />
        <AdminArea label="Excerpt" value={v.excerpt ?? ""} onChange={(t) => patch({ excerpt: t })} rows={2} />

        <div>
          <AdminLabel>Cover image</AdminLabel>
          <ImageUploader value={v.image ?? ""} onChange={(url) => patch({ image: url })} />
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <AdminSelect
            label="Category"
            value={v.category_slug ?? ""}
            onChange={(t) => patch({ category_slug: t })}
            required
          >
            <option value="">Select…</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect
            label="Host country"
            value={v.host_country_id ?? ""}
            onChange={(t) => patch({ host_country_id: t || null })}
          >
            <option value="">Select…</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </AdminSelect>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <AdminSelect
            label="Organization"
            value={v.organization_id ?? ""}
            onChange={(t) => {
              const org = organizations.find((o) => o.id === t);
              patch({ organization_id: t || null, organizer: org?.name || v.organizer || "" });
            }}
          >
            <option value="">None / custom</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </AdminSelect>
          <AdminText
            label="Organizer label"
            value={v.organizer ?? ""}
            onChange={(t) => patch({ organizer: t })}
          />
        </div>
        <AdminText label="Country label (fallback)" value={v.country ?? ""} onChange={(t) => patch({ country: t })} />

        <div className="grid gap-5 md:grid-cols-3">
          <AdminText
            label="Deadline"
            type="date"
            value={v.deadline ?? ""}
            onChange={(t) => patch({ deadline: t })}
          />
          <AdminToggle
            label="Rolling deadline"
            checked={!!v.deadline_is_rolling}
            onChange={(b) => patch({ deadline_is_rolling: b })}
          />
          <AdminSelect
            label="Funding type"
            value={v.funding_type ?? "unspecified"}
            onChange={(t) => patch({ funding_type: t as FundingType })}
          >
            {FUNDING_TYPES.map((t) => (
              <option key={t} value={t}>
                {fundingTypeLabel(t)}
              </option>
            ))}
          </AdminSelect>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <AdminText
            label="Funding (short)"
            value={v.funding ?? ""}
            onChange={(t) => patch({ funding: t })}
            placeholder="Fully funded"
          />
          <AdminText
            label="Funding amount"
            value={v.funding_amount ?? ""}
            onChange={(t) => patch({ funding_amount: t })}
          />
        </div>
        <AdminArea
          label="Funding details"
          value={v.funding_details ?? ""}
          onChange={(t) => patch({ funding_details: t })}
          rows={2}
        />

        <div className="grid gap-5 md:grid-cols-2">
          <AdminText
            label="Official URL"
            type="url"
            value={v.official_url ?? ""}
            onChange={(t) => patch({ official_url: t })}
          />
          <AdminText
            label="Application URL"
            type="url"
            value={v.application_url ?? ""}
            onChange={(t) => patch({ application_url: t })}
          />
        </div>

        <AdminArea
          label="Eligibility summary"
          value={v.eligibility_summary ?? ""}
          onChange={(t) => patch({ eligibility_summary: t })}
          rows={2}
        />

        <div>
          <AdminLabel>Overview (rich text)</AdminLabel>
          <RichTextEditor value={v.content_html ?? ""} onChange={(html) => patch({ content_html: html })} />
        </div>

        <LinesField label="Benefits (one per line)" value={v.benefits ?? []} onChange={(arr) => patch({ benefits: arr })} />
        <LinesField
          label="Eligibility (one per line)"
          value={v.eligibility ?? []}
          onChange={(arr) => patch({ eligibility: arr })}
        />
        <LinesField
          label="Required documents (one per line)"
          value={v.documents ?? []}
          onChange={(arr) => patch({ documents: arr })}
        />
        <LinesField
          label="Application process (one step per line)"
          value={v.process ?? []}
          onChange={(arr) => patch({ process: arr })}
        />

        {levels.length > 0 && (
          <div>
            <AdminLabel>Degree levels</AdminLabel>
            <div className="flex flex-wrap gap-2">
              {levels.map((l) => (
                <label key={l.id} className="inline-flex items-center gap-2 rounded-xl border border-rule px-3 py-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={(v.levelIds ?? []).includes(l.id)}
                    onChange={() => patch({ levelIds: toggleId(v.levelIds, l.id) })}
                  />
                  {l.name}
                </label>
              ))}
            </div>
          </div>
        )}

        {fields.length > 0 && (
          <div>
            <AdminLabel>Fields of study</AdminLabel>
            <div className="flex flex-wrap gap-2">
              {fields.map((f) => (
                <label key={f.id} className="inline-flex items-center gap-2 rounded-xl border border-rule px-3 py-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={(v.fieldIds ?? []).includes(f.id)}
                    onChange={() => patch({ fieldIds: toggleId(v.fieldIds, f.id) })}
                  />
                  {f.name}
                </label>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <AdminLabel>FAQs</AdminLabel>
            <button
              type="button"
              className="text-xs font-semibold text-bridge"
              onClick={() => patch({ faqs: [...(v.faqs ?? []), { question: "", answer: "" }] })}
            >
              Add FAQ
            </button>
          </div>
          <div className="space-y-3">
            {(v.faqs ?? []).map((faq, i) => (
              <div key={i} className="grid gap-2 rounded-xl border border-rule p-3 md:grid-cols-2">
                <input
                  value={faq.question}
                  onChange={(e) => {
                    const faqs = [...(v.faqs ?? [])];
                    faqs[i] = { ...faqs[i], question: e.target.value };
                    patch({ faqs });
                  }}
                  placeholder="Question"
                  className="rounded-xl border border-rule px-3 py-2 text-sm"
                />
                <input
                  value={faq.answer}
                  onChange={(e) => {
                    const faqs = [...(v.faqs ?? [])];
                    faqs[i] = { ...faqs[i], answer: e.target.value };
                    patch({ faqs });
                  }}
                  placeholder="Answer"
                  className="rounded-xl border border-rule px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <AdminText label="SEO title" value={v.seo_title ?? ""} onChange={(t) => patch({ seo_title: t })} />
          <AdminText
            label="Reading minutes"
            type="number"
            value={String(v.reading_minutes ?? 5)}
            onChange={(t) => patch({ reading_minutes: Number(t) })}
          />
        </div>
        <AdminArea
          label="SEO description"
          value={v.seo_description ?? ""}
          onChange={(t) => patch({ seo_description: t })}
          rows={2}
        />

        <AdminSelect
          label="Workflow status"
          value={v.status ?? "draft"}
          onChange={(t) => patch({ status: t as ContentStatus, published: t === "published" })}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </AdminSelect>

        <div className="grid gap-5 md:grid-cols-4">
          <AdminToggle label="Published" checked={!!v.published || v.status === "published"} onChange={(b) => patch({ published: b, status: b ? "published" : "draft" })} />
          <AdminToggle label="Verified" checked={!!v.is_verified} onChange={(b) => patch({ is_verified: b })} />
          <AdminToggle label="Featured" checked={!!v.featured} onChange={(b) => patch({ featured: b })} />
          <AdminToggle label="Trending" checked={!!v.trending} onChange={(b) => patch({ trending: b })} />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-rule pt-4">
          <button type="button" onClick={onClose} className="px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted hover:text-navy">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-navy px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </AdminModal>
  );
}

function LinesField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div>
      <AdminLabel>{label}</AdminLabel>
      <textarea
        rows={4}
        value={(value ?? []).join("\n")}
        onChange={(e) => onChange(parseLines(e.target.value))}
        className="w-full rounded-xl border border-rule px-3 py-2 font-mono text-sm outline-none focus:border-navy"
      />
    </div>
  );
}
