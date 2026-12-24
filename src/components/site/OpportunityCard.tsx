import { Link } from "@tanstack/react-router";
import { type Opportunity, type Category } from "@/data/opportunities";
import { DeadlineChip } from "@/components/site/DeadlineChip";
import { SaveButton } from "@/components/site/SaveButton";
import { formatDate } from "@/lib/format";
import {
  formatListingTitle,
  isFullyFunded,
  listingImage,
  organizationLabel,
} from "@/lib/listing-display";
import { fundingTypeLabel } from "@/lib/funding";
import { getDeadlineStatus } from "@/lib/opportunity-status";

interface Props {
  opportunity: Opportunity;
  variant?: "feature" | "default" | "compact";
  category?: Category;
  showReadTime?: boolean;
}

export function OpportunityCard({
  opportunity,
  variant = "default",
  category,
  showReadTime = false,
}: Props) {
  const isFeature = variant === "feature";
  const isCompact = variant === "compact";
  const levels = (opportunity.degreeLevelLabels ?? opportunity.degreeLevels ?? []).slice(0, 3);
  const title = formatListingTitle(opportunity);
  const org = organizationLabel(opportunity);
  const image = listingImage(opportunity);
  const funded = isFullyFunded(opportunity);
  const fundingLabel =
    opportunity.fundingType && opportunity.fundingType !== "unspecified"
      ? fundingTypeLabel(opportunity.fundingType)
      : null;
  const expired =
    !opportunity.deadlineIsRolling &&
    Boolean(opportunity.deadline?.trim()) &&
    getDeadlineStatus(opportunity.deadline) === "closed";

  if (isCompact) {
    return (
      <Link
        to="/opportunity/$slug"
        params={{ slug: opportunity.slug }}
        className="group flex gap-3 border-b border-rule py-3 last:border-b-0"
      >
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded border border-rule bg-navy-soft">
          <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-navy group-hover:text-bridge">
            {title}
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            {org}
            {opportunity.country ? ` · ${opportunity.country}` : ""}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <div className="group relative rounded border border-rule bg-surface p-4 transition-shadow hover:shadow-sm">
      <div className="absolute right-3 top-3 z-10">
        <SaveButton slug={opportunity.slug} />
      </div>
      <Link to="/opportunity/$slug" params={{ slug: opportunity.slug }} className="block">
        <div
          className={`overflow-hidden rounded border border-rule bg-navy-soft ${
            isFeature ? "aspect-video" : "aspect-[4/3]"
          }`}
        >
          <img
            src={image}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {funded && opportunity.verified && (
            <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success">
              Fully funded
            </span>
          )}
          {!funded && fundingLabel && (
            <span className="rounded bg-amber-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber">
              {fundingLabel}
            </span>
          )}
          {opportunity.verified && (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-success">Verified</span>
          )}
          {opportunity.isSponsored && (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">Sponsored</span>
          )}
          {expired && (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">Expired</span>
          )}
          {category?.label && (
            <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
              {category.label}
            </span>
          )}
        </div>
        <h3
          className={`mt-2 font-semibold leading-snug text-navy transition-colors group-hover:text-bridge ${
            isFeature ? "text-xl" : "text-base"
          }`}
        >
          {title}
        </h3>
        <p className="mt-1 text-xs text-ink-muted">
          {org}
          {opportunity.country ? ` · ${opportunity.country}` : ""}
        </p>
        {levels.length > 0 && (
          <p className="mt-1 text-xs text-ink-muted">{levels.join(" · ")}</p>
        )}
        {(isFeature || showReadTime) && opportunity.excerpt && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
            {opportunity.excerpt}
          </p>
        )}
        <div className="meta-row mt-2">
          {opportunity.publishedAt && <span>Published {formatDate(opportunity.publishedAt)}</span>}
          {showReadTime && opportunity.readingMinutes ? (
            <span>{opportunity.readingMinutes} min read</span>
          ) : null}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-rule pt-3">
          <DeadlineChip
            deadline={opportunity.deadline}
            rolling={opportunity.deadlineIsRolling}
            confidence={opportunity.deadlineConfidence}
            note={opportunity.deadlineNote}
          />
          <span className="text-xs font-semibold text-bridge">Read more</span>
        </div>
      </Link>
    </div>
  );
}
