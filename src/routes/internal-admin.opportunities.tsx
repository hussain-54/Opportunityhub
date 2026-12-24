import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ExternalLink, Pencil, Trash2, Plus, BadgeCheck, Eye } from "lucide-react";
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
import { parseLines, slugify } from "@/lib/slug";
import { fundingTypeLabel } from "@/lib/funding";
import { useAdminSaveHotkey } from "@/hooks/use-admin-save-hotkey";
import { useUnsavedWarning } from "@/hooks/use-unsaved-warning";
import { publicAdminHref } from "@/lib/admin-href";
import {
  deleteOpportunity,
  loadOpportunitiesPage,
  loadOpportunityRelations,
  markOpportunityVerified,
  saveOpportunity,
  setOpportunityPublication,
} from "@/lib/admin-opportunity-fns";
import {
  CONTENT_STATUSES,
  FUNDING_TYPES,
  type OpportunitySaveIntent,
} from "@/lib/opportunity-admin";
import type { ContentStatus, FundingType } from "@/data/opportunities";
import { useAuth } from "@/lib/use-auth";
import { isAdminRole } from "@/lib/roles";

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
  start_date: string | null;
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
  is_sponsored: boolean;
  sponsor_name: string | null;
  sponsor_campaign: string | null;
  sponsor_starts_at: string | null;
  sponsor_ends_at: string | null;
  sponsor_url: string | null;
  is_affiliate: boolean;
  affiliate_disclosure: string | null;
}

interface CatRow {
  slug: string;
  label: string;
}
interface CountryOpt {
  id: string;
  name: string;
  slug?: string;
  region_id?: string | null;
  region_slug?: string | null;
  region_name?: string | null;
}
interface RegionOpt {
  id: string;
  slug: string;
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

const empty = (): Partial<Row> & {
  levelIds?: string[];
  fieldIds?: string[];
  faqs?: FaqDraft[];
} => ({
  slug: "",
  title: "",
  excerpt: "",
  image: "",
  category_slug: "",
  country: "",
  host_country_id: null,
  deadline: "",
  start_date: "",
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
  source_url: "",
  deadline_note: "",
  deadline_confidence: "unknown",
  featured: false,
  trending: false,
  published: false,
  is_verified: false,
  status: "draft",
  reading_minutes: 5,
  seo_title: "",
  seo_description: "",
  is_sponsored: false,
  sponsor_name: "",
  sponsor_campaign: "",
  sponsor_starts_at: "",
  sponsor_ends_at: "",
  sponsor_url: "",
  is_affiliate: false,
  affiliate_disclosure: "",
  levelIds: [],
  fieldIds: [],
  faqs: [],
});

type ListView = "all" | "needs_verification";
type SortMode = "newest" | "deadline";

function AdminOpportunities() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [cats, setCats] = useState<CatRow[]>([]);
  const [countries, setCountries] = useState<CountryOpt[]>([]);
  const [regions, setRegions] = useState<RegionOpt[]>([]);
  const [levels, setLevels] = useState<LevelOpt[]>([]);
  const [fields, setFields] = useState<FieldOpt[]>([]);
  const [orgs, setOrgs] = useState<OrgOpt[]>([]);
  const [editing, setEditing] = useState<ReturnType<typeof empty> | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ListView>("all");
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [region, setRegion] = useState("");
  const [country, setCountry] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<SortMode>("newest");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);
  const [needsCount, setNeedsCount] = useState(0);

  async function load(nextPage = page) {
    setLoading(true);
    try {
      const data = await loadOpportunitiesPage({
        data: {
          q,
          category,
          region,
          country,
          status,
          view,
          sort,
          page: nextPage,
          pageSize,
        },
      });
      setRows((data.opportunities ?? []) as Row[]);
      setCats((data.categories ?? []) as CatRow[]);
      setCountries((data.countries ?? []) as CountryOpt[]);
      setRegions((data.regions ?? []) as RegionOpt[]);
      setLevels((data.levels ?? []) as LevelOpt[]);
      setFields((data.fields ?? []) as FieldOpt[]);
      setOrgs((data.organizations ?? []) as OrgOpt[]);
      setTotal(data.total ?? 0);
      setNeedsCount(data.needsVerificationCount ?? 0);
      setPage(data.page ?? nextPage);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load opportunities.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, category, region, country, status, sort]);

  useEffect(() => {
    const onNew = () => setEditing(empty());
    window.addEventListener("admin:new-opportunity", onNew);
    return () => window.removeEventListener("admin:new-opportunity", onNew);
  }, []);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const filteredCountries = useMemo(() => {
    if (!region) return countries;
    return countries.filter((c) => c.region_slug === region);
  }, [countries, region]);

  async function openEdit(row: Row) {
    try {
      const rel = await loadOpportunityRelations({ data: { id: row.id } });
      setEditing({
        ...row,
        deadline: row.deadline ?? "",
        start_date: row.start_date ?? "",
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
      void load(page);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function onPublishToggle(row: Row, intent: "publish" | "unpublish") {
    try {
      await setOpportunityPublication({ data: { id: row.id, intent } });
      toast.success(intent === "publish" ? "Published." : "Unpublished.");
      void load(page);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not update publication.");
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
      void load(page);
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
                view === "needs_verification"
                  ? "bg-navy text-white"
                  : "text-ink-muted hover:text-navy"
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

      <form
        className="mb-4 grid gap-3 md:grid-cols-3 lg:grid-cols-6"
        onSubmit={(e) => {
          e.preventDefault();
          void load(1);
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search title or slug"
          className="rounded-xl border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
        >
          <option value="">All categories</option>
          {cats.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={region}
          onChange={(e) => {
            setRegion(e.target.value);
            setCountry("");
          }}
          className="rounded-xl border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
        >
          <option value="">All regions</option>
          {regions.map((r) => (
            <option key={r.id} value={r.slug}>
              {r.name}
            </option>
          ))}
        </select>
        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="rounded-xl border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
        >
          <option value="">All countries</option>
          {filteredCountries.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
        >
          <option value="">All statuses</option>
          {CONTENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="flex-1 rounded-xl border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
          >
            <option value="newest">Newest</option>
            <option value="deadline">Deadline</option>
          </select>
          <button
            type="submit"
            className="rounded-xl border border-rule px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:border-navy"
          >
            Search
          </button>
        </div>
      </form>

      {loading ? (
        <AdminListSkeleton />
      ) : (
        <div className="overflow-x-auto border border-rule bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">Title</th>
                <th className="p-3">Status</th>
                <th className="p-3">Category</th>
                <th className="p-3">Country</th>
                <th className="p-3">Deadline</th>
                <th className="p-3">Flags</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3">
                    <div className="font-display font-bold text-navy">{r.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] uppercase text-ink-muted">
                      {r.slug}
                    </div>
                  </td>
                  <td className="p-3 font-mono text-[10px] uppercase text-ink-muted">
                    {r.status}
                    {r.published ? " · public" : " · hidden"}
                  </td>
                  <td className="p-3 font-mono text-[10px] uppercase text-ink-muted">
                    {r.category_slug}
                  </td>
                  <td className="p-3 text-ink-muted">{r.country || "—"}</td>
                  <td className="p-3 text-ink-muted">
                    {r.deadline_is_rolling ? "Rolling" : (r.deadline ?? "—")}
                  </td>
                  <td className="p-3 font-mono text-[10px] uppercase">
                    {r.needs_verification && <span className="text-amber-700">Needs check</span>}
                    {r.official_url_is_placeholder && (
                      <span className="ml-2 text-danger">Placeholder URL</span>
                    )}
                    {r.is_verified && <span className="ml-2 text-success">Verified</span>}
                    {r.is_test_data && <span className="ml-2 text-ink-muted">Test</span>}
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
                    <a
                      href={publicAdminHref("opportunities", "preview", r.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex p-2 text-navy hover:text-bridge"
                      title="Preview"
                    >
                      <Eye className="h-4 w-4" />
                    </a>
                    {r.published && r.status === "published" ? (
                      <button
                        type="button"
                        onClick={() => onPublishToggle(r, "unpublish")}
                        className="mr-1 rounded-lg border border-rule px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:border-navy"
                      >
                        Unpublish
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPublishToggle(r, "publish")}
                        className="mr-1 rounded-lg border border-rule px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:border-navy"
                      >
                        Publish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="p-2 text-navy hover:text-bridge"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(r.id)}
                      className="p-2 text-danger hover:opacity-70"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    {r.official_url ? (
                      <a
                        href={r.official_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex p-2 text-bridge"
                        title="Official URL"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : null}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-ink-muted">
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

      <div className="mt-4 flex items-center justify-between text-sm text-ink-muted">
        <span>
          {total} listing{total === 1 ? "" : "s"} · page {page} of {pageCount}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => void load(page - 1)}
            className="rounded-lg border border-rule px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= pageCount || loading}
            onClick={() => void load(page + 1)}
            className="rounded-lg border border-rule px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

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
            void load(page);
          }}
          onSoftSaved={(next) => {
            setEditing(next);
            void load(page);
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
  const { role } = useAuth();
  const canSponsor = isAdminRole(role);
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [autosaveLabel, setAutosaveLabel] = useState("");
  const vRef = useRef(v);
  vRef.current = v;
  const isNew = !v.id;
  useUnsavedWarning(dirty);
  const hostCountry = countries.find((c) => c.id === v.host_country_id);
  const isPublished = Boolean(v.published) && v.status === "published";

  function patch(p: Partial<typeof v>) {
    setDirty(true);
    setV((prev) => ({ ...prev, ...p }));
  }

  function toggleId(list: string[] | undefined, id: string) {
    const cur = list ?? [];
    return cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  }

  async function persist(opts?: {
    quiet?: boolean;
    close?: boolean;
    intent?: OpportunitySaveIntent;
  }) {
    const current = vRef.current;
    if (!current.title || !current.category_slug) {
      if (!opts?.quiet) toast.error("Title and category are required.");
      return false;
    }
    if (!opts?.quiet) setBusy(true);

    const slug = current.slug || slugify(current.title!);
    const contentHtml = current.content_html || "";
    const overviewFromHtml = htmlToParagraphs(contentHtml);
    const host = countries.find((c) => c.id === current.host_country_id);
    const org = organizations.find((o) => o.id === current.organization_id);
    const intent: OpportunitySaveIntent =
      opts?.intent ?? (current.published && current.status === "published" ? "save" : "draft");

    const payload = {
      slug,
      title: current.title!,
      excerpt: current.excerpt || "",
      image: current.image || "",
      category_slug: current.category_slug!,
      country: host?.name || current.country || "",
      host_country_id: current.host_country_id || null,
      organization_id: current.organization_id || null,
      deadline: current.deadline_is_rolling ? null : current.deadline || null,
      deadline_is_rolling: !!current.deadline_is_rolling,
      start_date: current.start_date || null,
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
      source_url: current.source_url || null,
      deadline_note: current.deadline_note || null,
      deadline_confidence: current.deadline_is_rolling
        ? "rolling"
        : current.deadline_confidence || (current.deadline ? "sourced" : "unknown"),
      featured: !!current.featured,
      trending: !!current.trending,
      is_verified: !!current.is_verified,
      reading_minutes: Number(current.reading_minutes) || 5,
      seo_title: current.seo_title || null,
      seo_description: current.seo_description || null,
      is_sponsored: !!current.is_sponsored,
      sponsor_name: current.sponsor_name || null,
      sponsor_campaign: current.sponsor_campaign || null,
      sponsor_starts_at: current.sponsor_starts_at || null,
      sponsor_ends_at: current.sponsor_ends_at || null,
      sponsor_url: current.sponsor_url || null,
      is_affiliate: !!current.is_affiliate,
      affiliate_disclosure: current.affiliate_disclosure || null,
    };

    try {
      const result = await saveOpportunity({
        data: {
          id: current.id,
          intent,
          payload,
          levelIds: current.levelIds ?? [],
          fieldIds: current.fieldIds ?? [],
          faqs: current.faqs ?? [],
        },
      });
      if (!opts?.quiet) {
        toast.success(
          intent === "publish" ? "Published." : intent === "draft" ? "Draft saved." : "Saved.",
        );
      }

      const next = {
        ...current,
        ...payload,
        id: result.id,
        published: result.published,
        status: result.status,
        published_at: result.publishedAt,
        deadline: payload.deadline ?? "",
        start_date: payload.start_date ?? "",
      };
      setV(next);
      setDirty(false);
      setAutosaveLabel(`Saved ${new Date().toLocaleTimeString()}`);
      if (opts?.close) onSaved();
      else onSoftSaved(next);
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Save failed.";
      if (!opts?.quiet) toast.error(message);
      else setAutosaveLabel("Autosave failed");
      return false;
    } finally {
      if (!opts?.quiet) setBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await persist({ close: true, intent: isPublished ? "save" : "draft" });
  }

  const persistRef = useRef(persist);
  persistRef.current = persist;
  const onHotSave = useCallback(() => {
    const current = vRef.current;
    const intent: OpportunitySaveIntent =
      current.published && current.status === "published" ? "save" : "draft";
    void persistRef.current({ close: false, intent });
  }, []);
  useAdminSaveHotkey(onHotSave);

  useEffect(() => {
    const draftLike = !v.published || v.status !== "published";
    if (!draftLike) return;
    const timer = window.setInterval(() => {
      if (!dirty || busy) return;
      if (!vRef.current.title || !vRef.current.category_slug) return;
      void persist({ quiet: true, intent: "draft" });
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

  async function unpublishCurrent() {
    if (!v.id) return;
    setBusy(true);
    try {
      const result = await setOpportunityPublication({ data: { id: v.id, intent: "unpublish" } });
      const next = {
        ...v,
        published: result.published,
        status: result.status,
        published_at: result.publishedAt,
      };
      setV(next);
      toast.success("Unpublished.");
      onSoftSaved(next);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not unpublish.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminModal title={isNew ? "New opportunity" : "Edit opportunity"} onClose={requestClose} wide>
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            {dirty ? "Unsaved changes" : "All changes saved"}
            {autosaveLabel ? ` · ${autosaveLabel}` : ""}
            {` · ${v.status ?? "draft"}`}
          </span>
          <span className="font-mono uppercase tracking-widest">
            Ctrl+S save draft · drafts autosave every 30s
          </span>
        </div>
        <AdminText
          label="Title"
          value={v.title ?? ""}
          onChange={(t) => patch({ title: t, slug: v.slug || slugify(t) })}
          required
        />
        <AdminText
          label="Slug (URL)"
          value={v.slug ?? ""}
          onChange={(t) => patch({ slug: slugify(t) })}
          required
        />
        <AdminArea
          label="Excerpt"
          value={v.excerpt ?? ""}
          onChange={(t) => patch({ excerpt: t })}
          rows={2}
        />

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
            onChange={(t) => {
              const selected = countries.find((c) => c.id === t);
              patch({ host_country_id: t || null, country: selected?.name || v.country || "" });
            }}
          >
            <option value="">Select…</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </AdminSelect>
        </div>
        <p className="text-xs text-ink-muted">
          Region: {hostCountry?.region_name || "Derived from the selected host country"}
        </p>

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
        <AdminText
          label="Country label (fallback)"
          value={v.country ?? ""}
          onChange={(t) => patch({ country: t })}
        />

        <div className="grid gap-5 md:grid-cols-3">
          <AdminText
            label="Opening date"
            type="date"
            value={v.start_date ?? ""}
            onChange={(t) => patch({ start_date: t })}
          />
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
        </div>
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
        <div className="grid gap-5 md:grid-cols-2">
          <AdminText
            label="Source URL"
            type="url"
            value={v.source_url ?? ""}
            onChange={(t) => patch({ source_url: t })}
            placeholder="Official page used to verify this listing"
          />
          <AdminText
            label="Deadline note"
            value={v.deadline_note ?? ""}
            onChange={(t) => patch({ deadline_note: t })}
            placeholder="Course-specific or institution-specific deadline"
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
          <RichTextEditor
            value={v.content_html ?? ""}
            onChange={(html) => patch({ content_html: html })}
          />
        </div>

        <LinesField
          label="Benefits (one per line)"
          value={v.benefits ?? []}
          onChange={(arr) => patch({ benefits: arr })}
        />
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
                <label
                  key={l.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-rule px-3 py-1.5 text-sm"
                >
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
                <label
                  key={f.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-rule px-3 py-1.5 text-sm"
                >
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
          <AdminText
            label="SEO title"
            value={v.seo_title ?? ""}
            onChange={(t) => patch({ seo_title: t })}
          />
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

        {canSponsor ? (
          <div className="space-y-4 rounded-xl border border-rule p-4">
            <AdminToggle
              label="Sponsored listing"
              checked={!!v.is_sponsored}
              onChange={(b) => patch({ is_sponsored: b })}
            />
            <div className="grid gap-5 md:grid-cols-2">
              <AdminText
                label="Sponsor name"
                value={v.sponsor_name ?? ""}
                onChange={(t) => patch({ sponsor_name: t })}
              />
              <AdminText
                label="Sponsor campaign"
                value={v.sponsor_campaign ?? ""}
                onChange={(t) => patch({ sponsor_campaign: t })}
              />
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <AdminText
                label="Sponsor start"
                type="date"
                value={(v.sponsor_starts_at ?? "").slice(0, 10)}
                onChange={(t) => patch({ sponsor_starts_at: t })}
              />
              <AdminText
                label="Sponsor end"
                type="date"
                value={(v.sponsor_ends_at ?? "").slice(0, 10)}
                onChange={(t) => patch({ sponsor_ends_at: t })}
              />
            </div>
            <AdminText
              label="Sponsor destination URL"
              type="url"
              value={v.sponsor_url ?? ""}
              onChange={(t) => patch({ sponsor_url: t })}
            />
            <AdminToggle
              label="Affiliate link"
              checked={!!v.is_affiliate}
              onChange={(b) => patch({ is_affiliate: b })}
            />
            <AdminArea
              label="Affiliate disclosure"
              value={v.affiliate_disclosure ?? ""}
              onChange={(t) => patch({ affiliate_disclosure: t })}
              rows={2}
            />
          </div>
        ) : null}

        <div className="grid gap-5 md:grid-cols-3">
          <AdminToggle
            label="Verified"
            checked={!!v.is_verified}
            onChange={(b) => patch({ is_verified: b })}
          />
          <AdminToggle
            label="Featured"
            checked={!!v.featured}
            onChange={(b) => patch({ featured: b })}
          />
          <AdminToggle
            label="Trending"
            checked={!!v.trending}
            onChange={(b) => patch({ trending: b })}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-rule pt-4">
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted hover:text-navy"
          >
            Cancel
          </button>
          {v.id ? (
            <a
              href={publicAdminHref("opportunities", "preview", v.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:text-bridge"
            >
              Preview
            </a>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void persist({ close: false, intent: "draft" })}
            className="rounded-xl border border-rule px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:border-navy disabled:opacity-60"
          >
            Save draft
          </button>
          {isPublished ? (
            <>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-navy px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
              >
                {busy ? "Saving…" : "Save"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void unpublishCurrent()}
                className="rounded-xl border border-rule px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:border-navy disabled:opacity-60"
              >
                Unpublish
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void persist({ close: true, intent: "publish" })}
              className="rounded-xl bg-navy px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
            >
              {busy ? "Saving…" : "Publish"}
            </button>
          )}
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
