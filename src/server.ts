import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import {
  isBuildTime,
  isProbeAdminPath,
  isPublicAdminRequest,
  isSecretAdminRequest,
  rewriteInternalToPublic,
  rewritePublicToInternal,
  rewriteSecretToPublic,
  tryGetAdminBasePath,
  INTERNAL_ADMIN_PREFIX,
  PUBLIC_ADMIN_PREFIX,
} from "./lib/admin-path";
import { withSecurityHeaders, withAdminSecurityHeaders } from "./lib/security-headers";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;
let bootChecked = false;

/**
 * Hard boot gates for production traffic.
 * Conventional /admin does not require ADMIN_BASE_PATH.
 */
function ensureBootEnv() {
  if (bootChecked) return;
  if (isBuildTime()) {
    bootChecked = true;
    return;
  }
  if (process.env.NODE_ENV === "production") {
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
      url.pathname.startsWith(PUBLIC_ADMIN_PREFIX)
    ) {
      return null;
    }
    const legacy = tryGetAdminBasePath();
    if (legacy && isSecretAdminRequest(url.pathname, legacy)) return null;

    const { getSql } = await import("./lib/db");
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
    const sql = getSql();
    const rows = await sql`
      select to_path, status_code
      from redirects
      where from_path = ${path}
      limit 1
    `;
    const data = rows[0] as { to_path?: string; status_code?: number } | undefined;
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

function normalizePath(pathname: string): string {
  const p = pathname.replace(/\/+$/, "") || "/";
  return p;
}

/** Map Location headers from internal routes to public /admin URLs. */
function mapLocationHeaderToPublic(response: Response): Response {
  const loc = response.headers.get("location");
  if (!loc) return response;
  try {
    const abs = new URL(loc, "http://local.invalid");
    if (abs.pathname.startsWith(INTERNAL_ADMIN_PREFIX)) {
      const mapped = rewriteInternalToPublic(abs.pathname) + abs.search + abs.hash;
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

/**
 * Follow public↔internal admin redirects on the server so the browser never sees a
 * 307 back to the same /admin URL (that pattern caused a redirect loop with secret paths).
 */
async function settleAdminResponse(
  handler: ServerEntry,
  response: Response,
  request: Request,
  env: unknown,
  ctx: unknown,
  originalPublicPathname: string,
): Promise<Response> {
  let currentRequest = request;
  let current = response;
  for (let hop = 0; hop < 4; hop++) {
    if (current.status < 300 || current.status >= 400) {
      return mapLocationHeaderToPublic(current);
    }
    const loc = current.headers.get("location");
    if (!loc) return mapLocationHeaderToPublic(current);

    let abs: URL;
    try {
      abs = new URL(loc, currentRequest.url);
    } catch {
      return mapLocationHeaderToPublic(current);
    }

    let nextInternal = abs.pathname;
    if (isPublicAdminRequest(nextInternal)) {
      nextInternal = rewritePublicToInternal(nextInternal);
    } else if (!nextInternal.startsWith(INTERNAL_ADMIN_PREFIX)) {
      return mapLocationHeaderToPublic(current);
    }

    const mappedPublic = rewriteInternalToPublic(nextInternal);
    // Browser would loop if we emitted this Location for the URL it already asked for.
    if (normalizePath(mappedPublic) === normalizePath(originalPublicPathname)) {
      const nextUrl = new URL(currentRequest.url);
      nextUrl.pathname = nextInternal;
      nextUrl.search = abs.search;
      nextUrl.hash = abs.hash;
      currentRequest = new Request(nextUrl.toString(), {
        method: "GET",
        headers: currentRequest.headers,
      });
      current = await handler.fetch(currentRequest, env, ctx);
      current = await normalizeCatastrophicSsrResponse(current);
      continue;
    }

    return mapLocationHeaderToPublic(current);
  }
  console.error("admin redirect settle exceeded hop limit", originalPublicPathname);
  return new Response(renderErrorPage(500), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

function bootFailureCode(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/UPSTASH/i.test(message)) return "incomplete_UPSTASH_config";
  return "boot_error";
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);
      const pathname = url.pathname;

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

      // Raw internal path + classic CMS probes → identical 404
      if (isProbeAdminPath(pathname)) {
        return withSecurityHeaders(plain404());
      }

      // Legacy secret ADMIN_BASE_PATH bookmarks → permanent /admin
      const legacyBase = tryGetAdminBasePath();
      if (legacyBase && isSecretAdminRequest(pathname, legacyBase)) {
        const dest = rewriteSecretToPublic(pathname, legacyBase) + url.search + url.hash;
        return withSecurityHeaders(Response.redirect(new URL(dest, url.origin), 301));
      }

      let effectiveRequest = request;
      let isAdminTraffic = false;

      // Conventional public admin entry
      if (isPublicAdminRequest(pathname)) {
        isAdminTraffic = true;
        effectiveRequest = rewriteRequestUrl(request, rewritePublicToInternal(pathname));
      }

      const redirected = await tryRedirect(effectiveRequest);
      if (redirected) {
        return withSecurityHeaders(mapLocationHeaderToPublic(redirected));
      }

      const handler = await getServerEntry();
      let response = await handler.fetch(effectiveRequest, env, ctx);
      response = await normalizeCatastrophicSsrResponse(response);
      if (isAdminTraffic) {
        response = await settleAdminResponse(
          handler,
          response,
          effectiveRequest,
          env,
          ctx,
          pathname,
        );
        return withAdminSecurityHeaders(response);
      }
      response = mapLocationHeaderToPublic(response);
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
