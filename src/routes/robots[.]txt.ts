import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { getSiteUrl } from "@/lib/site-url";
import { getSiteSetting } from "@/lib/ops";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const base = getSiteUrl() || new URL(request.url).origin;
        let extra = "";
        try {
          const value = await getSiteSetting<{ robots_extra?: string; maintenance_mode?: boolean }>("site");
          if (value?.maintenance_mode) {
            return new Response(`User-agent: *\nDisallow: /\n`, {
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            });
          }
          if (value?.robots_extra) extra = `\n${value.robots_extra.trim()}\n`;
        } catch {
          // fall through with defaults
        }

        const body = [
          "User-agent: *",
          "Allow: /",
          "Disallow: /admin",
          "Disallow: /internal-admin",
          "Disallow: /auth",
          "Disallow: /api/",
          "Disallow: /account",
          `Sitemap: ${base}/sitemap.xml`,
          `# RSS: ${base}/feed.xml`,
          extra,
        ]
          .filter(Boolean)
          .join("\n");

        return new Response(body, {
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
