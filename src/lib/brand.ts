/** Public-facing brand — keep internal DB/API identifiers unchanged. */
export const BRAND_NAME = "FutureBridge";
export const BRAND_NAME_DISPLAY = "FutureBridge";
export const BRAND_TAGLINE = "Your next opportunity starts here.";
export const BRAND_TAGLINE_ALT =
  "Discover scholarships, fellowships, global careers and ideas that move you forward.";
export const BRAND_JOURNAL = "Guidelines";
export const BRAND_NEWS = "News & Insights";
export const BRAND_EDITORS = "FutureBridge Editors";
export const BRAND_COPYRIGHT = "FutureBridge";
export const BRAND_SITE_DESCRIPTION =
  "Discover scholarships, fellowships, internships, grants and global career opportunities. Filter by country, degree level, and deadline.";
export const BRAND_HERO_HEADLINE = "Your next opportunity starts here.";
export const BRAND_HERO_SUPPORT =
  "Explore scholarships, fellowships, internships, grants and global career opportunities.";

export function pageTitle(segment?: string) {
  return segment ? `${segment} — ${BRAND_NAME}` : `${BRAND_NAME} — ${BRAND_SITE_DESCRIPTION}`;
}

/** Short default title for browser tabs when description is too long. */
export function defaultTitle() {
  return `${BRAND_NAME} — ${BRAND_TAGLINE}`;
}
