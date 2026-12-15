import type { FundingType } from "@/data/opportunities";

export const FUNDING_TYPES: readonly FundingType[] = [
  "fully_funded",
  "partially_funded",
  "paid",
  "free",
  "self_funded",
  "unspecified",
] as const;

const LABELS: Record<FundingType, string> = {
  fully_funded: "Fully funded",
  partially_funded: "Partially funded",
  paid: "Paid",
  free: "Free",
  self_funded: "Self-funded",
  unspecified: "Funding TBA",
};

export function fundingTypeLabel(type: FundingType | string | null | undefined): string {
  if (!type) return LABELS.unspecified;
  return LABELS[type as FundingType] ?? String(type).replace(/_/g, " ");
}
