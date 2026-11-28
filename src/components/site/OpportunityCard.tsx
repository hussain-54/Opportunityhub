import { Link } from "@tanstack/react-router";
import { BadgeCheck } from "lucide-react";
import { type Opportunity, type Category } from "@/data/opportunities";
import { deadlineLabel } from "@/lib/format";
import { getDeadlineStatus } from "@/lib/opportunity-status";
import { fundingTypeLabel } from "@/lib/funding";
import { SaveButton } from "@/components/site/SaveButton";

interface Props {
  opportunity: Opportunity;
  variant?: "feature" | "default";
  category?: Category;
}

export function OpportunityCard({ opportunity, variant = "default", category }: Props) {
  const isFeature = variant === "feature";
  const label = category?.label ?? opportunity.category.replace(/-/g, " ");
  const deadlineStatus = getDeadlineStatus(opportunity.deadline);
  const levels = (opportunity.degreeLevelLabels ?? opportunity.degreeLevels ?? []).slice(0, 2);
  const fundingBadge =
    opportunity.fundingType && opportunity.fundingType !== "unspecified"
      ? fundingTypeLabel(opportunity.fundingType)
      : opportunity.funding;

  return (
    <div className="group relative">
      <div className="absolute right-0 top-0 z-10">
        <SaveButton slug={opportunity.slug} />
      </div>
      <Link to="/opportunity/$slug" params={{ slug: opportunity.slug }} className="block">
        <div
          className={`relative overflow-hidden rounded-2xl bg-navy-soft ${
            isFeature ? "aspect-[16/10]" : "aspect-[4/3]"
          }`}
        >
          <img
            src={opportunity.image}
            alt={opportunity.title}
            loading="lazy"
            decoding="async"
            width={isFeature ? 960 : 640}
            height={isFeature ? 600 : 480}
            className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-bridge px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white capitalize">
            {label}
          </span>
          {opportunity.verified && (
            <span className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-success">
              <BadgeCheck className="h-3 w-3" /> Verified
            </span>
          )}
          {deadlineStatus === "closed" && (
            <span className="rounded-md bg-ink-muted/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              Closed
            </span>
          )}
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            {opportunity.country}
          </span>
        </div>
        {levels.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {levels.map((level) => (
              <span
                key={level}
                className="rounded-md border border-rule px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-navy"
              >
                {level}
              </span>
            ))}
          </div>
        )}
        <h3
          className={`mt-3 font-display font-bold leading-snug text-navy transition-colors group-hover:text-bridge ${
            isFeature ? "text-2xl" : "text-lg"
          }`}
        >
          {opportunity.title}
        </h3>
        {isFeature && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
            {opportunity.excerpt}
          </p>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-rule pt-3">
          <div className="flex flex-col">
            <span className="font-mono text-[9px] uppercase text-ink-muted/70">Deadline</span>
            <span
              className={`font-mono text-xs font-bold ${
                deadlineStatus === "closed" ? "text-ink-muted" : "text-danger"
              }`}
            >
              {opportunity.deadlineIsRolling ? "Rolling" : deadlineLabel(opportunity.deadline)}
            </span>
          </div>
          <div className="flex flex-col text-right">
            <span className="font-mono text-[9px] uppercase text-ink-muted/70">Funding</span>
            <span className="font-mono text-xs font-bold text-navy">{fundingBadge}</span>
          </div>
        </div>
      </Link>
    </div>
  );
}
