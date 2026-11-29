import { Search } from "lucide-react";
import type { Category, FundingType } from "@/data/opportunities";
import type { Country, DegreeLevel, Region } from "@/lib/taxonomy";
import { fundingTypeLabel } from "@/lib/funding";
import type { OpportunitySearchParams, SortKey, StatusFilter } from "@/lib/opportunity-filters";
import { Constants } from "@/integrations/supabase/types";

type Props = {
  value: OpportunitySearchParams;
  onChange: (next: OpportunitySearchParams) => void;
  categories: Category[];
  countries: Country[];
  countryFallback: string[];
  regions: Region[];
  levels: DegreeLevel[];
  showCategory?: boolean;
};

const FUNDING_TYPES = Constants.public.Enums.funding_type as unknown as FundingType[];

export function OpportunityFilters({
  value,
  onChange,
  categories,
  countries,
  countryFallback,
  regions,
  levels,
  showCategory = true,
}: Props) {
  function patch(partial: Partial<OpportunitySearchParams>) {
    onChange({ ...value, ...partial });
  }

  const countryOptions =
    countries.length > 0
      ? countries.map((c) => ({ value: c.slug, label: c.name }))
      : countryFallback.map((c) => ({ value: c, label: c }));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-rule bg-surface px-3 py-2">
        <Search className="h-4 w-4 shrink-0 text-ink-muted" />
        <input
          value={value.q ?? ""}
          onChange={(e) => patch({ q: e.target.value })}
          placeholder="Search by title, country, organization, or keyword"
          className="flex-1 bg-transparent py-2 text-sm outline-none"
          aria-label="Search opportunities"
        />
      </div>
      <div className="grid gap-2 rounded-xl border border-rule bg-surface p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {showCategory && (
          <FilterSelect
            label="Category"
            value={value.category ?? "all"}
            onChange={(v) => patch({ category: v === "all" ? undefined : v })}
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </FilterSelect>
        )}
        {regions.length > 0 && (
          <FilterSelect
            label="Region"
            value={value.region ?? "all"}
            onChange={(v) => patch({ region: v === "all" ? undefined : v })}
          >
            <option value="all">All regions</option>
            {regions.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.name}
              </option>
            ))}
          </FilterSelect>
        )}
        <FilterSelect
          label="Country"
          value={value.country ?? "all"}
          onChange={(v) => patch({ country: v === "all" ? undefined : v })}
        >
          <option value="all">All countries</option>
          {countryOptions.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </FilterSelect>
        {levels.length > 0 && (
          <FilterSelect
            label="Degree level"
            value={value.level ?? "all"}
            onChange={(v) => patch({ level: v === "all" ? undefined : v })}
          >
            <option value="all">All levels</option>
            {levels.map((l) => (
              <option key={l.slug} value={l.slug}>
                {l.name}
              </option>
            ))}
          </FilterSelect>
        )}
        <FilterSelect
          label="Funding type"
          value={value.fundingType ?? "fully_funded"}
          onChange={(v) => patch({ fundingType: v === "all" ? "all" : v })}
        >
          <option value="fully_funded">Fully funded</option>
          <option value="all">All funding types</option>
          {FUNDING_TYPES.filter((t) => t !== "unspecified" && t !== "fully_funded").map((t) => (
            <option key={t} value={t}>
              {fundingTypeLabel(t)}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          label="Status"
          value={value.status ?? "open"}
          onChange={(v) => patch({ status: v as StatusFilter })}
        >
          <option value="open">Open</option>
          <option value="all">Include closed</option>
          <option value="closed">Closed only</option>
        </FilterSelect>
        <FilterSelect
          label="Sort"
          value={value.sort ?? "newest"}
          onChange={(v) => patch({ sort: v as SortKey })}
        >
          <option value="newest">Newest first</option>
          <option value="deadline">Deadline soonest</option>
          <option value="title">Title A–Z</option>
        </FilterSelect>
        <label className="flex items-end gap-2 pb-2">
          <input
            type="checkbox"
            checked={value.fundingType === "all" || (value.fundingType != null && value.fundingType !== "fully_funded")}
            onChange={(e) =>
              patch({ fundingType: e.target.checked ? "all" : "fully_funded" })
            }
            className="h-4 w-4 accent-[var(--bridge,#1F6FEB)]"
          />
          <span className="text-sm text-navy">Include partially funded</span>
        </label>
        <label className="flex items-end gap-2 pb-2">
          <input
            type="checkbox"
            checked={!!value.verified}
            onChange={(e) => patch({ verified: e.target.checked || undefined })}
            className="h-4 w-4 accent-[var(--bridge,#1F6FEB)]"
          />
          <span className="text-sm text-navy">Verified only</span>
        </label>
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[9px] font-bold uppercase tracking-widest text-ink-muted/70">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-rule bg-paper px-2 py-2 font-sans text-sm outline-none"
      >
        {children}
      </select>
    </label>
  );
}
