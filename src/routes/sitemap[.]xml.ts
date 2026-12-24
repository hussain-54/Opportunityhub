import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { listActiveOrganizations, listCategories, listPublishedOpportunityIndex, listBlogPosts } from "@/lib/content";
import { listCountries, listRegions } from "@/lib/taxonomy";
import { getSiteUrl } from "@/lib/site-url";

interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const base = getSiteUrl() || new URL(request.url).origin;
        const [categories, opportunities, blogPosts, regions, countries, organizations] = await Promise.all([
          listCategories().catch(() => []),
          listPublishedOpportunityIndex(2000).catch(() => []),
          listBlogPosts().catch(() => []),
          listRegions().catch(() => []),
          listCountries().catch(() => []),
          listActiveOrganizations().catch(() => []),
        ]);

        const entries: SitemapEntry[] = [
          { path: "/", changefreq: "daily", priority: "1.0" },
          { path: "/opportunities", changefreq: "daily", priority: "0.9" },
          { path: "/search", changefreq: "daily", priority: "0.7" },
          { path: "/advertise", changefreq: "monthly", priority: "0.4" },
          { path: "/editorial-policy", changefreq: "yearly", priority: "0.4" },
          { path: "/deadlines", changefreq: "daily", priority: "0.8" },
          { path: "/blog", changefreq: "weekly", priority: "0.7" },
          { path: "/guidelines", changefreq: "weekly", priority: "0.7" },
          { path: "/about", changefreq: "monthly", priority: "0.5" },
          { path: "/contact", changefreq: "monthly", priority: "0.5" },
          { path: "/subscribe", changefreq: "monthly", priority: "0.4" },
          { path: "/submit", changefreq: "monthly", priority: "0.5" },
          { path: "/security", changefreq: "yearly", priority: "0.3" },
          { path: "/privacy", changefreq: "yearly", priority: "0.3" },
          { path: "/terms", changefreq: "yearly", priority: "0.3" },
          { path: "/disclaimer", changefreq: "yearly", priority: "0.3" },
          { path: "/cookies", changefreq: "yearly", priority: "0.3" },
          ...categories.map((c) => ({ path: `/category/${c.slug}`, changefreq: "daily" as const, priority: "0.8" })),
          ...regions.map((r) => ({ path: `/region/${r.slug}`, changefreq: "weekly" as const, priority: "0.7" })),
          ...countries.map((c) => ({ path: `/country/${c.slug}`, changefreq: "weekly" as const, priority: "0.6" })),
          ...organizations.map((o) => ({ path: `/organization/${o.slug}`, changefreq: "weekly" as const, priority: "0.6" })),
          ...opportunities.map((o) => ({ path: `/opportunity/${o.slug}`, lastmod: o.publishedAt, changefreq: "weekly" as const, priority: "0.8" })),
          ...blogPosts.map((b) => ({ path: `/blog/${b.slug}`, lastmod: b.publishedAt, changefreq: "monthly" as const, priority: "0.6" })),
        ];

        const urls = entries.map((e) =>
          [
            `  <url>`,
            `    <loc>${base}${e.path}</loc>`,
            e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ].filter(Boolean).join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
