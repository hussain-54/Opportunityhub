import { z } from "zod/v3";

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

/** Dev / build-time fallback when ADMIN_BASE_PATH is unset (never for live prod traffic). */
export const DEV_ADMIN_BASE_PATH = "fbdevconsole01x";

/** True while Vite/Nitro is bundling (Vercel build sets NODE_ENV=production). */
export function isBuildTime(): boolean {
  // Explicit build lifecycle — reliable during `npm run build` / `vite build`.
  if (process.env.npm_lifecycle_event === "build") return true;
  if (process.env.VITE_COMMAND === "build") return true;
  const argv = process.argv.join(" ");
  if (/\bvite\b/.test(argv) && /\bbuild\b/.test(argv)) return true;

  // NITRO_BUILD can leak into Vercel serverless env. Only trust it when we are
  // clearly NOT serving traffic (no VERCEL_URL).
  if (process.env.NITRO_BUILD === "1" || process.env.NITRO_BUILD === "true") {
    if (process.env.VERCEL === "1" && process.env.VERCEL_URL) return false;
    return true;
  }
  return false;
}

export function resolveAdminBasePath(): string {
  const fromEnv = tryGetAdminBasePath();
  if (fromEnv) return fromEnv;
  // Allow bundling/prerender without failing the Vercel build when env is missing yet
  if (process.env.NODE_ENV !== "production" || isBuildTime()) {
    return DEV_ADMIN_BASE_PATH;
  }
  return getAdminBasePath();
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

/**
 * SSR-only marker so the client router can rewrite `/${ADMIN_BASE_PATH}` ↔
 * `/internal-admin` without baking the secret into the JS bundle.
 * Present only on successful admin SSR responses.
 */
export const ADMIN_BASE_META_NAME = "fb-app-base";

/** Read validated admin base from the SSR meta tag (browser only). */
export function readAdminBaseFromDocument(
  doc: Pick<Document, "querySelector"> | null | undefined =
    typeof document !== "undefined" ? document : undefined,
): string | null {
  if (!doc) return null;
  const raw = doc
    .querySelector(`meta[name="${ADMIN_BASE_META_NAME}"]`)
    ?.getAttribute("content")
    ?.trim();
  if (!raw) return null;
  const parsed = AdminBasePathSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * Base used by TanStack Router `rewrite` input/output.
 * Server: env. Client: SSR meta (never a VITE_* leak).
 */
export function resolveRouterAdminBase(): string | null {
  return tryGetAdminBasePath() ?? readAdminBaseFromDocument();
}

/**
 * Soft check for operators/tests. Does not throw — public SSR must not depend on this.
 * Returns whether a valid ADMIN_BASE_PATH is configured.
 */
export function assertAdminPathEnvForProduction(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  // Vercel/Vite set NODE_ENV=production during bundling; do not fail the build.
  if (isBuildTime()) return true;
  return tryGetAdminBasePath() !== null;
}
