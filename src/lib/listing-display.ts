import type { Opportunity } from "@/data/opportunities";
import { daysUntil } from "@/lib/format";

export function isFullyFunded(op: Opportunity): boolean {
  return op.fundingType === "fully_funded";
}

export function isScholarship(op: Opportunity): boolean {
  return op.category === "scholarships";
}

/** Live counter: fully funded scholarships (fallback: all fully funded). */
export function countLiveFullyFundedScholarships(ops: Opportunity[]): number {
  const scholarships = ops.filter((o) => isScholarship(o) && isFullyFunded(o));
  if (scholarships.length > 0) return scholarships.length;
  return ops.filter(isFullyFunded).length;
}

export function filterFullyFunded(ops: Opportunity[]): Opportunity[] {
  return ops.filter(isFullyFunded);
}

/** Display title: "Name 2027 in Country | Fully Funded" when not already present. */
export function formatListingTitle(op: Opportunity): string {
  const raw = (op.title ?? "").trim();
  if (!raw) return "Untitled opportunity";

  const lower = raw.toLowerCase();
  const hasFunded = lower.includes("fully funded") || lower.includes("partially funded");
  const yearMatch = raw.match(/\b(20\d{2})\b/);
  const year =
    yearMatch?.[1] ??
    String(new Date(op.publishedAt || Date.now()).getFullYear() + (new Date().getMonth() >= 8 ? 1 : 0));

  const country = (op.country || "").trim();
  const hasCountry = country && lower.includes(country.toLowerCase());

  let base = raw;
  if (!yearMatch) {
    base = `${base} ${year}`;
  }
  if (country && !hasCountry) {
    base = `${base} in ${country}`;
  }
  if (!hasFunded && isFullyFunded(op)) {
    base = `${base} | Fully Funded`;
  } else if (!hasFunded && op.fundingType === "partially_funded") {
    base = `${base} | Partially Funded`;
  }
  return base.replace(/\s+/g, " ").trim();
}

export function organizationLabel(op: Opportunity): string {
  return op.organizationName || op.organizer || "Organization TBA";
}

export function daysLeftLabel(op: Opportunity): string {
  if (op.deadlineIsRolling || op.deadlineConfidence === "rolling") return "Rolling";
  if (!op.deadline?.trim()) return "TBA";
  const days = daysUntil(op.deadline);
  if (Number.isNaN(days)) return "TBA";
  if (days < 0) return "Closed";
  if (days === 0) return "Today";
  return `${days}d left`;
}

export const PLACEHOLDER_IMAGE =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect fill="#e3e8f0" width="640" height="360"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#5b6b82" font-family="system-ui,sans-serif" font-size="18">No image</text></svg>`,
  );

export function listingImage(op: { image?: string }): string {
  return op.image?.trim() ? op.image : PLACEHOLDER_IMAGE;
}
