import { PUBLIC_ADMIN_PREFIX } from "@/lib/admin-path";

/**
 * Build public admin href under /admin (full page navigation).
 *
 * Compatible call shapes:
 * - publicAdminHref("login")
 * - publicAdminHref(adminBase, "login")  // legacy base ignored when it looks like a base token
 * - publicAdminHref(adminBase)           // → /admin
 */
export function publicAdminHref(baseOrSegment?: string, ...segments: string[]): string {
  const raw = [baseOrSegment, ...segments]
    .flatMap((s) => String(s ?? "").split("/"))
    .map((s) => s.replace(/^\/+|\/+$/g, ""))
    .filter(Boolean);

  let pathParts = raw;
  if (raw.length > 0) {
    const first = raw[0]!;
    const looksLikeLegacyBase =
      first === "admin" ||
      first === "fbdevconsole01x" ||
      (first.length >= 12 && /^[a-z0-9]+$/.test(first));
    if (looksLikeLegacyBase) pathParts = raw.slice(1);
  }

  const rest = pathParts.join("/");
  return rest ? `${PUBLIC_ADMIN_PREFIX}/${rest}` : PUBLIC_ADMIN_PREFIX;
}
