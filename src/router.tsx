import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { rewriteInternalToPublic, rewritePublicToInternal } from "@/lib/admin-path";

/**
 * Client-only rewrite: browser URL is /admin/*, route tree is /internal-admin/*.
 * Must NOT run on the server — server.ts already rewrites the Request URL, and
 * applying output rewrite during SSR caused a 307 redirect loop (0591607).
 */
function clientOnlyAdminRewrite() {
  if (typeof document === "undefined") return undefined;
  return {
    input: ({ url }: { url: URL }) => {
      const pathname = rewritePublicToInternal(url.pathname);
      if (pathname === url.pathname) return;
      url.pathname = pathname;
      return url;
    },
    output: ({ url }: { url: URL }) => {
      const pathname = rewriteInternalToPublic(url.pathname);
      if (pathname === url.pathname) return;
      url.pathname = pathname;
      return url;
    },
  };
}

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    rewrite: clientOnlyAdminRewrite(),
  });

  return router;
};
