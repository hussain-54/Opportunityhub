/** Public-facing brand — keep internal DB/API identifiers unchanged. */
export const BRAND_NAME = "FutureBridge";
export const BRAND_NAME_DISPLAY = "FutureBridge";
export const BRAND_TAGLINE = "Fully funded scholarships and global study opportunities.";
export const BRAND_TAGLINE_ALT = "Find fully funded scholarships by country, university, or degree.";
export const BRAND_JOURNAL = "Guidelines";
export const BRAND_EDITORS = "FutureBridge Editors";
export const BRAND_COPYRIGHT = "FutureBridge";
export const BRAND_SITE_DESCRIPTION =
  "Browse fully funded scholarships, fellowships, grants, and study-abroad programs worldwide. Filter by country, degree level, and deadline.";

export function pageTitle(segment?: string) {
  return segment ? `${segment} — ${BRAND_NAME}` : `${BRAND_NAME} — ${BRAND_SITE_DESCRIPTION}`;
}

/** Short default title for browser tabs when description is too long. */
export function defaultTitle() {
  return `${BRAND_NAME} — Fully funded scholarships`;
}
