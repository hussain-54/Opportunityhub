// Type definitions for opportunities, categories, and blog posts.
// Data is fetched from Supabase via src/lib/content.ts.

export type CategorySlug = string;

export interface Category {
  slug: string;
  label: string;
  icon: string;
  blurb: string;
}

export type FundingType =
  | "fully_funded"
  | "partially_funded"
  | "tuition_only"
  | "paid"
  | "unpaid"
  | "free"
  | "self_funded"
  | "unspecified";

export type ContentStatus = "draft" | "in_review" | "scheduled" | "published" | "archived";

export type DeadlineConfidence =
  | "sourced"
  | "conflicting"
  | "estimated"
  | "rolling"
  | "unknown";

export interface Opportunity {
  slug: string;
  title: string;
  excerpt: string;
  image: string;
  category: string;
  country: string;
  deadline: string;
  funding: string;
  fundingAmount?: string;
  fundingType?: FundingType;
  fundingDetails?: string;
  organizer: string;
  organizationId?: string;
  organizationSlug?: string;
  organizationName?: string;
  organizationLogoUrl?: string;
  eligibility: string[];
  benefits: string[];
  documents: string[];
  process: string[];
  overview: string[];
  contentHtml?: string;
  officialUrl: string;
  applicationUrl?: string;
  eligibilitySummary?: string;
  deadlineIsRolling?: boolean;
  deadlineConfidence?: DeadlineConfidence;
  deadlineNote?: string;
  sourceUrl?: string;
  officialUrlIsPlaceholder?: boolean;
  applicationFeeNote?: string;
  needsVerification?: boolean;
  isTestData?: boolean;
  verified?: boolean;
  verifiedAt?: string;
  featured?: boolean;
  trending?: boolean;
  status?: ContentStatus;
  hostCountryId?: string;
  hostCountrySlug?: string;
  hostCountryIso2?: string;
  regionSlug?: string;
  eligibleCountrySlugs?: string[];
  eligibleRegionSlugs?: string[];
  degreeLevels?: string[];
  degreeLevelLabels?: string[];
  fieldLabels?: string[];
  startDate?: string;
  faqs?: OpportunityFaq[];
  publishedAt: string;
  readingMinutes: number;
  saveCount?: number;
  isSponsored?: boolean;
  sponsorName?: string;
  isAffiliate?: boolean;
  affiliateDisclosure?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface OpportunityFaq {
  question: string;
  answer: string;
  sortOrder: number;
}

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  publishedAt: string;
  readingMinutes: number;
  image: string;
  body: string[];
  contentHtml?: string;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  canonicalUrl?: string;
  ogImage?: string;
  imageAlt?: string;
  authorSlug?: string;
  authorId?: string;
}
