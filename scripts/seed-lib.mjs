import { z } from "zod";

export const DeadlineConfidence = z.enum([
  "sourced",
  "conflicting",
  "estimated",
  "rolling",
  "unknown",
]);

export const SeedOpportunitySchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1),
  categories: z.array(z.string().min(1)).min(1),
  organization: z.string().min(1),
  host_country_iso2: z.string().length(2),
  funding: z.string().min(1),
  levels: z.array(z.string().min(1)).default([]),
  deadline: z.string().nullable().optional(),
  deadline_is_rolling: z.boolean().optional().default(false),
  deadline_confidence: DeadlineConfidence,
  deadline_note: z.string().nullable().optional(),
  official_url: z.string().min(1),
  official_url_is_placeholder: z.boolean(),
  source_url: z.string().nullable().optional(),
  summary: z.string().min(1),
  eligibility_summary: z.string().nullable().optional(),
  is_featured: z.boolean().optional().default(false),
  application_fee_note: z.string().nullable().optional(),
});

export const SeedFileSchema = z.object({
  generated_on: z.string().optional(),
  note: z.string().optional(),
  opportunities: z.array(SeedOpportunitySchema).min(1),
});

export function trimDeep(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(trimDeep);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = trimDeep(v);
    return out;
  }
  return value;
}

export function labelFromSlug(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function slugify(input) {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function fundingTypeFromSeed(funding) {
  const f = String(funding || "").toLowerCase();
  if (f === "fully_funded" || f === "fully-funded") return "fully_funded";
  if (f === "partially_funded" || f === "partially-funded") return "partially_funded";
  if (f === "paid") return "paid";
  if (f === "free") return "free";
  if (f === "self_funded" || f === "self-funded") return "self_funded";
  return "unspecified";
}

export function fundingLabel(type) {
  const map = {
    fully_funded: "Fully funded",
    partially_funded: "Partially funded",
    paid: "Paid",
    free: "Free",
    self_funded: "Self-funded",
    unspecified: "Funding TBA",
  };
  return map[type] || type;
}

export function levelSlug(level) {
  const l = String(level || "").toLowerCase();
  if (l === "bachelor" || l === "undergraduate" || l === "bachelors") return "bachelor";
  if (l === "masters" || l === "master" || l === "msc") return "masters";
  if (l === "phd" || l === "doctoral") return "phd";
  if (l === "mba") return "mba";
  if (l === "professional" || l === "early-career") return "professional";
  return slugify(l);
}

export function levelName(slug) {
  const map = {
    bachelor: "Bachelor",
    masters: "Masters",
    phd: "PhD",
    mba: "MBA",
    professional: "Professional / early career",
  };
  return map[slug] || labelFromSlug(slug);
}

/** ISO2 → { name, region_slug } for common seed countries */
export const ISO2_META = {
  GB: { name: "United Kingdom", region: "europe" },
  US: { name: "United States", region: "north-america" },
  DE: { name: "Germany", region: "europe" },
  FR: { name: "France", region: "europe" },
  CH: { name: "Switzerland", region: "europe" },
  AT: { name: "Austria", region: "europe" },
  NL: { name: "Netherlands", region: "europe" },
  SE: { name: "Sweden", region: "europe" },
  NO: { name: "Norway", region: "europe" },
  DK: { name: "Denmark", region: "europe" },
  FI: { name: "Finland", region: "europe" },
  IT: { name: "Italy", region: "europe" },
  ES: { name: "Spain", region: "europe" },
  PT: { name: "Portugal", region: "europe" },
  IE: { name: "Ireland", region: "europe" },
  BE: { name: "Belgium", region: "europe" },
  JP: { name: "Japan", region: "asia" },
  KR: { name: "South Korea", region: "asia" },
  CN: { name: "China", region: "asia" },
  IN: { name: "India", region: "asia" },
  SG: { name: "Singapore", region: "asia" },
  AU: { name: "Australia", region: "oceania" },
  NZ: { name: "New Zealand", region: "oceania" },
  CA: { name: "Canada", region: "north-america" },
  ZA: { name: "South Africa", region: "africa" },
  KE: { name: "Kenya", region: "africa" },
  NG: { name: "Nigeria", region: "africa" },
  EG: { name: "Egypt", region: "africa" },
  AE: { name: "United Arab Emirates", region: "middle-east" },
  SA: { name: "Saudi Arabia", region: "middle-east" },
  BR: { name: "Brazil", region: "latin-america" },
  MX: { name: "Mexico", region: "latin-america" },
  CL: { name: "Chile", region: "latin-america" },
  TR: { name: "Türkiye", region: "europe" },
  PL: { name: "Poland", region: "europe" },
  CZ: { name: "Czechia", region: "europe" },
  HU: { name: "Hungary", region: "europe" },
  RO: { name: "Romania", region: "europe" },
  GR: { name: "Greece", region: "europe" },
  TW: { name: "Taiwan", region: "asia" },
  HK: { name: "Hong Kong", region: "asia" },
  MY: { name: "Malaysia", region: "asia" },
  TH: { name: "Thailand", region: "asia" },
  ID: { name: "Indonesia", region: "asia" },
  PH: { name: "Philippines", region: "asia" },
  VN: { name: "Vietnam", region: "asia" },
  PK: { name: "Pakistan", region: "asia" },
  BD: { name: "Bangladesh", region: "asia" },
  XX: { name: "Multiple / Global", region: "global" },
  EU: { name: "European Union", region: "europe" },
};

export function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function clip(s, max) {
  const t = String(s || "").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}…`;
}

export function buildContentHtml(row, opts) {
  const org = opts.organizationName || row.organization;
  const country = opts.countryName || row.host_country_iso2;
  const funding = fundingLabel(fundingTypeFromSeed(row.funding));
  const levels = (row.levels || []).map(levelSlug).map(levelName).join(", ") || "See official page";
  const deadlineText = row.deadline_is_rolling || row.deadline_confidence === "rolling"
    ? "Rolling"
    : row.deadline
      ? row.deadline
      : "Not announced yet";

  const parts = [];
  parts.push(`<h2>Overview</h2><p>${escapeHtml(row.summary)}</p>`);
  parts.push("<h2>Key facts</h2><ul>");
  parts.push(`<li><strong>Organisation:</strong> ${escapeHtml(org)}</li>`);
  parts.push(`<li><strong>Host country:</strong> ${escapeHtml(country)}</li>`);
  parts.push(`<li><strong>Funding:</strong> ${escapeHtml(funding)}</li>`);
  parts.push(`<li><strong>Levels:</strong> ${escapeHtml(levels)}</li>`);
  parts.push(`<li><strong>Deadline:</strong> ${escapeHtml(deadlineText)}</li>`);
  parts.push("</ul>");

  if (row.eligibility_summary) {
    parts.push(`<h2>Who can apply</h2><p>${escapeHtml(row.eligibility_summary)}</p>`);
  }
  if (row.deadline_note) {
    parts.push(`<h2>Deadline details</h2><p>${escapeHtml(row.deadline_note)}</p>`);
  }
  if (row.application_fee_note) {
    parts.push(`<h2>Fees</h2><p>${escapeHtml(row.application_fee_note)}</p>`);
  }
  parts.push(
    "<h2>How to apply</h2><p>Apply through the official programme page and confirm the latest eligibility rules, deadlines, and required documents before you submit. Requirements can change between cycles.</p>",
  );

  parts.push("<h2>FAQ</h2>");
  parts.push(
    `<h3>When is the deadline?</h3><p>${escapeHtml(
      row.deadline_note ||
        (row.deadline_is_rolling || row.deadline_confidence === "rolling"
          ? "Applications are accepted on a rolling basis. Confirm current windows on the official site."
          : row.deadline
            ? `The listed deadline is ${row.deadline}. Always confirm on the official page.`
            : "A fixed deadline has not been announced yet. Check the official website."),
    )}</p>`,
  );
  parts.push(
    `<h3>Is it funded?</h3><p>${escapeHtml(
      `This opportunity is listed as ${funding}. Confirm award amounts and what costs are covered on the official page.`,
    )}</p>`,
  );
  parts.push(
    `<h3>Who can apply?</h3><p>${escapeHtml(
      row.eligibility_summary ||
        "Eligibility depends on the programme. Review nationality, degree stage, and other criteria on the official page.",
    )}</p>`,
  );

  return parts.join("\n");
}

export function buildFaqs(row) {
  const funding = fundingLabel(fundingTypeFromSeed(row.funding));
  return [
    {
      question: "When is the deadline?",
      answer:
        row.deadline_note ||
        (row.deadline_is_rolling || row.deadline_confidence === "rolling"
          ? "Applications are accepted on a rolling basis. Confirm current windows on the official site."
          : row.deadline
            ? `The listed deadline is ${row.deadline}. Always confirm on the official page.`
            : "A fixed deadline has not been announced yet. Check the official website."),
      sort_order: 0,
    },
    {
      question: "Is it funded?",
      answer: `This opportunity is listed as ${funding}. Confirm award amounts and what costs are covered on the official page.`,
      sort_order: 1,
    },
    {
      question: "Who can apply?",
      answer:
        row.eligibility_summary ||
        "Eligibility depends on the programme. Review nationality, degree stage, and other criteria on the official page.",
      sort_order: 2,
    },
  ];
}
