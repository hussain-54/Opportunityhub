import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { Category } from "@/data/opportunities";

import appCss from "../styles.css?url";
import { reportAppError } from "../lib/error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { BRAND_NAME, BRAND_SITE_DESCRIPTION, defaultTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

const THEME_BOOT_SCRIPT = `(function(){try{var k='futurebridge-theme';var t=localStorage.getItem(k);var d=window.matchMedia('(prefers-color-scheme: dark)').matches;var dark=t==='dark'||(t!=='light'&&d);var r=document.documentElement;r.classList.toggle('dark',dark);r.style.colorScheme=dark?'dark':'light';}catch(e){}})();`;

const PublicCategoriesContext = createContext<Category[]>([]);

export function usePublicCategories() {
  return useContext(PublicCategoriesContext);
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="max-w-md text-center">
        <span className="eyebrow text-bridge">404</span>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">
          Page not found
        </h1>
        <p className="mt-3 text-sm text-ink-muted">
          The page you requested is missing or may have moved. Try search, or browse popular categories.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            to="/search"
            className="inline-flex items-center rounded-xl bg-bridge px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-navy"
          >
            Search opportunities
          </Link>
          <Link
            to="/"
            className="inline-flex items-center rounded-xl border border-rule bg-surface px-5 py-2.5 text-sm font-semibold text-navy transition-colors hover:border-bridge"
          >
            Go home
          </Link>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
          <Link to="/opportunities" className="text-bridge hover:underline">
            All opportunities
          </Link>
          <Link to="/deadlines" className="text-bridge hover:underline">
            Deadlines
          </Link>
          <Link to="/blog" className="text-bridge hover:underline">
            News & Insights
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    const err = error instanceof Error ? error : new Error(String(error));
    reportAppError(err, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-2xl font-bold text-navy">This page didn&apos;t load</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-bridge"
          >
            Try again
          </button>
          <a
            href="/"
            className="rounded-xl border border-rule bg-surface px-5 py-2.5 text-sm font-semibold text-navy transition-colors hover:border-bridge"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async () => {
    const { listCategories } = await import("@/lib/content");
    const categories = await listCategories().catch(() => []);
    return { categories };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: defaultTitle() },
      { name: "description", content: BRAND_SITE_DESCRIPTION },
      { name: "author", content: BRAND_NAME },
      { property: "og:site_name", content: BRAND_NAME },
      { property: "og:type", content: "website" },
      { property: "og:url", content: absoluteUrl("/") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@FutureBridge" },
      { name: "theme-color", content: "#102440" },
      { name: "msapplication-TileColor", content: "#102440" },
      { property: "og:image", content: absoluteUrl("/brand/og-default.svg") },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&family=Source+Sans+3:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Source+Serif+4:ital,wght@0,500;0,600;0,650;0,700;1,400&display=swap",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: BRAND_NAME,
          url: absoluteUrl("/"),
          description: BRAND_SITE_DESCRIPTION,
          logo: absoluteUrl("/brand/icon.svg"),
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { categories } = Route.useLoaderData();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <PublicCategoriesContext.Provider value={categories ?? []}>
          <Outlet />
        </PublicCategoriesContext.Provider>
        <Toaster position="top-center" richColors />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
