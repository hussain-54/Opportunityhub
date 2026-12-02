import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import {
  isBuildTime,
  isProbeAdminPath,
  isSecretAdminRequest,
  rewriteInternalToSecret,
  rewriteSecretToInternal,
  tryGetAdminBasePath,
  INTERNAL_ADMIN_PREFIX,
} from "./lib/admin-path";
import { withSecurityHeaders, withAdminSecurityHeaders } from "./lib/security-headers";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;
let bootChecked = false;

/**
 * Hard boot gates for production traffic.
 * ADMIN_BASE_PATH is NOT a public-site gate: missing/invalid values disable the
 * private admin entry path only. Public SSR must keep serving.
 */
function ensureBootEnv() {
  if (bootChecked) return;
  // Do not throw during `vite build` — Vercel sets NODE_ENV=production while bundling
  if (isBuildTime()) {
    bootChecked = true;
    return;
  }
  if (process.env.NODE_ENV === "production") {
    // Phase B: set REQUIRE_UPSTASH=true (or provide Redis env) to hard-fail without Redis
    if (
      process.env.REQUIRE_UPSTASH === "true" ||
      process.env.UPSTASH_REDIS_REST_URL ||
      process.env.UPSTASH_REDIS_REST_TOKEN
    ) {
      if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
        throw new Error(
          "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required when Redis is enabled",
        );
      }
    }
  }
  bootChecked = true;
}

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/** Identical plain 404 — same body as public not-found style page. */
function plain404(): Response {
  return new Response(renderErrorPage(404), {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow, noarchive",
    },
  });
}

async function tryRedirect(request: Request): Promise<Response | null> {
  try {
    const url = new URL(request.url);
    if (
      url.pathname.startsWith("/api/") ||
      url.pathname.startsWith(INTERNAL_ADMIN_PREFIX) ||
      url.pathname.startsWith("/admin")
    ) {
      return null;
    }
    const base = tryGetAdminBasePath();
    if (base && isSecretAdminRequest(url.pathname, base)) return null;

    const { getSupabaseEnv, createSupabaseFetch } = await import("./integrations/supabase/fetch");
    const { createClient } = await import("@supabase/supabase-js");
    const { url: sbUrl, anonKey } = getSupabaseEnv();
    if (!sbUrl || !anonKey) return null;
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
    const supabase = createClient(sbUrl, anonKey, {
      global: { fetch: createSupabaseFetch(anonKey) },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await supabase
      .from("redirects")
      .select("to_path, status_code")
      .eq("from_path", path)
      .maybeSingle();
    if (!data?.to_path) return null;
    const location = data.to_path.startsWith("http")
      ? data.to_path
      : `${url.origin}${data.to_path.startsWith("/") ? data.to_path : `/${data.to_path}`}`;
    return Response.redirect(location, data.status_code || 301);
  } catch {
    return null;
  }
}

function rewriteRequestUrl(request: Request, newPathname: string): Request {
  const url = new URL(request.url);
  url.pathname = newPathname;
  return new Request(url.toString(), request);
}

function mapLocationHeader(response: Response, base: string): Response {
  const loc = response.headers.get("location");
  if (!loc) return response;
  try {
    const abs = new URL(loc, "http://local.invalid");
    if (abs.pathname.startsWith(INTERNAL_ADMIN_PREFIX)) {
      const mapped = rewriteInternalToSecret(abs.pathname, base) + abs.search + abs.hash;
      const headers = new Headers(response.headers);
      headers.set("location", mapped);
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }
  } catch {
    /* ignore */
  }
  return response;
}

function bootFailureCode(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/ADMIN_BASE_PATH/i.test(message)) return "missing_or_invalid_ADMIN_BASE_PATH";
  if (/UPSTASH/i.test(message)) return "incomplete_UPSTASH_config";
  return "boot_error";
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);
      const pathname = url.pathname;

      // Deploy/health probe: only hard-fail on fatal boot gates (e.g. incomplete Redis).
      // Missing ADMIN_BASE_PATH is reported by /api/health JSON, not as a site outage.
      if (pathname === "/api/health" || pathname === "/api/health/") {
        try {
          ensureBootEnv();
        } catch (bootError) {
          console.error(bootError);
          return withSecurityHeaders(
            Response.json(
              { ok: false, code: bootFailureCode(bootError) },
              { status: 503 },
            ),
          );
        }
        const healthHandler = await getServerEntry();
        return withSecurityHeaders(await healthHandler.fetch(request, env, ctx));
      }

      ensureBootEnv();

      // Direct probes and raw internal path → identical 404
      if (isProbeAdminPath(pathname)) {
        return withSecurityHeaders(plain404());
      }

      // Soft-resolve: public site works without ADMIN_BASE_PATH; admin console stays dark.
      const base = tryGetAdminBasePath();
      let effectiveRequest = request;
      let isAdminTraffic = false;

      if (base && isSecretAdminRequest(pathname, base)) {
        isAdminTraffic = true;
        const internalPath = rewriteSecretToInternal(pathname, base);
        effectiveRequest = rewriteRequestUrl(request, internalPath);
      }

      const redirected = await tryRedirect(effectiveRequest);
      if (redirected) {
        return withSecurityHeaders(base ? mapLocationHeader(redirected, base) : redirected);
      }

      const handler = await getServerEntry();
      let response = await handler.fetch(effectiveRequest, env, ctx);
      response = await normalizeCatastrophicSsrResponse(response);
      if (base) {
        response = mapLocationHeader(response, base);
      }

      if (isAdminTraffic) {
        return withAdminSecurityHeaders(response);
      }
      return withSecurityHeaders(response);
    } catch (error) {
      console.error(error);
      return withSecurityHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
