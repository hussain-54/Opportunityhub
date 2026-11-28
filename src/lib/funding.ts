import type { FundingType } from "@/data/opportunities";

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
