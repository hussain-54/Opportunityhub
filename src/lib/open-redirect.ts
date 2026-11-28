const ALLOW_PREFIXES = [
  "/",
  "/opportunities",
  "/opportunity/",
  "/category/",
  "/blog",
  "/saved",
  "/deadlines",
  "/account/",
  "/subscribe",
  "/submit",
  "/about",
  "/contact",
  "/security",
];

/** Post-login `next` must be a same-origin relative path on an allowlist. */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const path = raw.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
  if (path.includes("://")) return "/";
  const ok = ALLOW_PREFIXES.some((p) => path === p || path.startsWith(p === "/" ? "/" : p));
  // Reject admin-ish paths even if somehow present
  if (path.startsWith("/admin") || path.startsWith("/internal-admin")) return "/";
  return ok ? path : "/";
}
