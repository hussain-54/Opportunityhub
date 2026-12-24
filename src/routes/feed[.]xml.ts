import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { listPublishedOpportunityIndex } from "@/lib/content";
import { getSiteUrl } from "@/lib/site-url";
import { BRAND_NAME, BRAND_SITE_DESCRIPTION } from "@/lib/brand";

function escapeXml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const Route = createFileRoute("/feed.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const base = getSiteUrl() || new URL(request.url).origin;
        const opportunities = await listPublishedOpportunityIndex(50).catch(() => []);
        const items = opportunities.map((op) => {
          const link = `${base}/opportunity/${op.slug}`;
          const pub = op.publishedAt ? new Date(op.publishedAt).toUTCString() : new Date().toUTCString();
          return [
            "<item>",
            `<title>${escapeXml(op.title)}</title>`,
            `<link>${escapeXml(link)}</link>`,
            `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
            `<pubDate>${pub}</pubDate>`,
            `<description>${escapeXml(op.excerpt || "")}</description>`,
            op.category ? `<category>${escapeXml(op.category)}</category>` : null,
            "</item>",
          ]
            .filter(Boolean)
            .join("\n");
        });

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">`,
          `<channel>`,
          `<title>${escapeXml(BRAND_NAME)} opportunities</title>`,
          `<link>${escapeXml(base)}</link>`,
          `<description>${escapeXml(BRAND_SITE_DESCRIPTION)}</description>`,
          `<language>en</language>`,
          `<atom:link href="${escapeXml(`${base}/feed.xml`)}" rel="self" type="application/rss+xml" />`,
          ...items,
          `</channel>`,
          `</rss>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/rss+xml; charset=utf-8",
            "Cache-Control": "public, max-age=1800",
          },
        });
      },
    },
  },
});
