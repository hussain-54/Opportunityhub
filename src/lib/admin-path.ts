import { z } from "zod/v3";

/**
 * Conventional public admin URL prefix (browser-visible).
 * File routes remain under INTERNAL_ADMIN_PREFIX; server + client rewrite map between them.
 */
export const PUBLIC_ADMIN_PREFIX = "/admin";
export const PUBLIC_ADMIN_SEGMENT = "admin";

/** TanStack file-route prefix (never exposed as a working public URL). */
export const INTERNAL_ADMIN_PREFIX = "/internal-admin";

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

/** Legacy optional secret segment (migration redirects only; not required for /admin). */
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

/** Server-only: read and validate legacy ADMIN_BASE_PATH (optional). */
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

/** @deprecated Dev-only legacy fallback; conventional /admin does not need this. */
export const DEV_ADMIN_BASE_PATH = "fbdevconsole01x";

/** True while Vite/Nitro is bundling (Vercel build sets NODE_ENV=production). */
export function isBuildTime(): boolean {
  if (process.env.npm_lifecycle_event === "build") return true;
  if (process.env.VITE_COMMAND === "build") return true;
  const argv = process.argv.join(" ");
  if (/\bvite\b/.test(argv) && /\bbuild\b/.test(argv)) return true;

  if (process.env.NITRO_BUILD === "1" || process.env.NITRO_BUILD === "true") {
    if (process.env.VERCEL === "1" && process.env.VERCEL_URL) return false;
    return true;
  }
  return false;
}

/** @deprecated Prefer PUBLIC_ADMIN_SEGMENT; kept for legacy callers. */
export function resolveAdminBasePath(): string {
  return PUBLIC_ADMIN_SEGMENT;
}

/** Build a public admin URL path under /admin. */
export function adminPath(...segments: string[]): string {
  const rest = segments
    .flatMap((s) => String(s).split("/"))
    .map((s) => s.trim())
    .filter(Boolean)
    .join("/");
  return rest ? `${PUBLIC_ADMIN_PREFIX}/${rest}` : PUBLIC_ADMIN_PREFIX;
}

/**
 * Probe / honeypot paths that must never serve the console.
 * /admin is the real public entry and is NOT a probe.
 */
export function isProbeAdminPath(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  const probes = [
    "/internal-admin",
    "/wp-admin",
    "/administrator",
    "/login",
  ];
  return probes.some((probe) => p === probe || p.startsWith(`${probe}/`));
}

export function isPublicAdminRequest(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  return p === PUBLIC_ADMIN_PREFIX || p.startsWith(`${PUBLIC_ADMIN_PREFIX}/`);
}

export function isSecretAdminRequest(pathname: string, base: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  return p === `/${base}` || p.startsWith(`/${base}/`);
}

/** Map public /admin → internal /internal-admin route path. */
export function rewritePublicToInternal(pathname: string): string {
  if (pathname === PUBLIC_ADMIN_PREFIX || pathname === `${PUBLIC_ADMIN_PREFIX}/`) {
    return INTERNAL_ADMIN_PREFIX;
  }
  if (pathname.startsWith(`${PUBLIC_ADMIN_PREFIX}/`)) {
    return INTERNAL_ADMIN_PREFIX + pathname.slice(PUBLIC_ADMIN_PREFIX.length);
  }
  return pathname;
}

/** Map internal /internal-admin → public /admin path. */
export function rewriteInternalToPublic(pathname: string): string {
  if (pathname === INTERNAL_ADMIN_PREFIX || pathname === `${INTERNAL_ADMIN_PREFIX}/`) {
    return PUBLIC_ADMIN_PREFIX;
  }
  if (pathname.startsWith(`${INTERNAL_ADMIN_PREFIX}/`)) {
    return PUBLIC_ADMIN_PREFIX + pathname.slice(INTERNAL_ADMIN_PREFIX.length);
  }
  return pathname;
}

/** Legacy: map secret path → internal route path. */
export function rewriteSecretToInternal(pathname: string, base: string): string {
  const prefix = `/${base}`;
  if (pathname === prefix || pathname === `${prefix}/`) return INTERNAL_ADMIN_PREFIX;
  if (pathname.startsWith(`${prefix}/`)) {
    return INTERNAL_ADMIN_PREFIX + pathname.slice(prefix.length);
  }
  return pathname;
}

/** Legacy: map internal path → secret path (migration Location mapping only). */
export function rewriteInternalToSecret(pathname: string, base: string): string {
  if (pathname === INTERNAL_ADMIN_PREFIX || pathname === `${INTERNAL_ADMIN_PREFIX}/`) {
    return `/${base}`;
  }
  if (pathname.startsWith(`${INTERNAL_ADMIN_PREFIX}/`)) {
    return `/${base}` + pathname.slice(INTERNAL_ADMIN_PREFIX.length);
  }
  return pathname;
}

/** Map a legacy secret URL onto the conventional /admin URL. */
export function rewriteSecretToPublic(pathname: string, base: string): string {
  return rewriteInternalToPublic(rewriteSecretToInternal(pathname, base));
}

/**
 * Soft check — conventional /admin no longer depends on ADMIN_BASE_PATH.
 * Always true for production boot of the public console entry.
 */
export function assertAdminPathEnvForProduction(): boolean {
  return true;
}
