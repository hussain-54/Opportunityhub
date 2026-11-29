/** Build public admin href from secret base (full page navigation). */
export function publicAdminHref(base: string, ...segments: string[]): string {
  const rest = segments
    .flatMap((s) => String(s).split("/"))
    .map((s) => s.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean)
    .join("/");
  return rest ? `/${base}/${rest}` : `/${base}`;
}
