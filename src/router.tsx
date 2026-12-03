import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import {
  resolveRouterAdminBase,
  rewriteInternalToSecret,
  rewriteSecretToInternal,
} from "@/lib/admin-path";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Browser URL stays on the secret path; route tree uses /internal-admin/*.
    // Server already rewrites the Request in src/server.ts; the client needs the
    // same mapping or hydration rematches the secret URL and lands on 404.
    rewrite: {
      input: ({ url }) => {
        const base = resolveRouterAdminBase();
        if (!base) return;
        const pathname = rewriteSecretToInternal(url.pathname, base);
        if (pathname === url.pathname) return;
        url.pathname = pathname;
        return url;
      },
      output: ({ url }) => {
        const base = resolveRouterAdminBase();
        if (!base) return;
        const pathname = rewriteInternalToSecret(url.pathname, base);
        if (pathname === url.pathname) return;
        url.pathname = pathname;
        return url;
      },
    },
  });

  return router;
};
