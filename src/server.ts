import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { withSecurityHeaders } from "./lib/security-headers";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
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

async function tryRedirect(request: Request): Promise<Response | null> {
  try {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin")) return null;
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

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const redirected = await tryRedirect(request);
      if (redirected) return withSecurityHeaders(redirected);
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      return withSecurityHeaders(normalized);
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
