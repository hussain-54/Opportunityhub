import { z } from "zod";

const DENYLIST = new Set([
  "admin",
  "login",
  "dashboard",
  "wp-admin",
  "wpadmin",
  "panel",
  "console",
  "manage",
  "management",
  "internal-admin",
  "internaladmin",
  "administrator",
  "auth",
  "account",
  "api",
  "static",
  "assets",
]);

export const INTERNAL_ADMIN_PREFIX = "/internal-admin";

export const AdminBasePathSchema = z
  .string()
  .min(12, "ADMIN_BASE_PATH must be at least 12 characters")
  .max(64)
  .regex(/^[a-z0-9]+$/, "ADMIN_BASE_PATH must be lowercase letters and digits only")
  .refine((v) => !DENYLIST.has(v), "ADMIN_BASE_PATH uses a reserved word");

export function validateAdminBasePath(raw: string | undefined | null): string {
  const parsed = AdminBasePathSchema.safeParse((raw ?? "").trim());
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => i.message).join("; ");
    throw new Error(`Invalid ADMIN_BASE_PATH: ${msg}`);
  }
  return parsed.data;
}

/** Server-only: read and validate ADMIN_BASE_PATH. */
export function getAdminBasePath(): string {
  return validateAdminBasePath(process.env.ADMIN_BASE_PATH);
}

export function tryGetAdminBasePath(): string | null {
  try {
    return getAdminBasePath();
  } catch {
    return null;
  }
}

/** Dev fallback when ADMIN_BASE_PATH is unset (never used in production). */
export const DEV_ADMIN_BASE_PATH = "fbdevconsole01x";

export function resolveAdminBasePath(): string {
  if (process.env.NODE_ENV === "production") return getAdminBasePath();
  return tryGetAdminBasePath() ?? DEV_ADMIN_BASE_PATH;
}

/** Build a public admin URL path (leading slash, no trailing slash except root). */
export function adminPath(...segments: string[]): string {
  const base = getAdminBasePath();
  const rest = segments
    .flatMap((s) => String(s).split("/"))
    .map((s) => s.trim())
    .filter(Boolean)
    .join("/");
  return rest ? `/${base}/${rest}` : `/${base}`;
}

export function isProbeAdminPath(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  const probes = [
    "/admin",
    "/internal-admin",
    "/wp-admin",
    "/administrator",
    "/login",
  ];
  return probes.some((probe) => p === probe || p.startsWith(`${probe}/`));
}

export function isSecretAdminRequest(pathname: string, base: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  return p === `/${base}` || p.startsWith(`/${base}/`);
}

/** Map public secret path → internal route path. */
export function rewriteSecretToInternal(pathname: string, base: string): string {
  const prefix = `/${base}`;
  if (pathname === prefix || pathname === `${prefix}/`) return INTERNAL_ADMIN_PREFIX;
  if (pathname.startsWith(`${prefix}/`)) {
    return INTERNAL_ADMIN_PREFIX + pathname.slice(prefix.length);
  }
  return pathname;
}

/** Map internal path → public secret path (for Location headers / links). */
export function rewriteInternalToSecret(pathname: string, base: string): string {
  if (pathname === INTERNAL_ADMIN_PREFIX || pathname === `${INTERNAL_ADMIN_PREFIX}/`) {
    return `/${base}`;
  }
  if (pathname.startsWith(`${INTERNAL_ADMIN_PREFIX}/`)) {
    return `/${base}` + pathname.slice(INTERNAL_ADMIN_PREFIX.length);
  }
  return pathname;
}

export function assertAdminPathEnvForProduction() {
  if (process.env.NODE_ENV !== "production") return;
  getAdminBasePath();
}
