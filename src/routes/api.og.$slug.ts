import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { getOpportunityBySlug } from "@/lib/content";
import { BRAND_NAME } from "@/lib/brand";

function escapeXml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapTitle(title: string, max = 64): string[] {
  const words = title.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length > max && current) {
      lines.push(current);
      current = w;
      if (lines.length >= 3) break;
    } else {
      current = next;
    }
  }
  if (current && lines.length < 3) lines.push(current);
  return lines;
}

export const Route = createFileRoute("/api/og/$slug")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const op = await getOpportunityBySlug(params.slug).catch(() => null);
        const title = op?.title ?? "Opportunity";
        const meta = [op?.country, op?.funding, op?.deadline ? `Deadline ${op.deadline}` : null]
          .filter(Boolean)
          .join(" · ");
        const lines = wrapTitle(title);

        const textNodes = lines
          .map(
            (line, i) =>
              `<text x="64" y="${180 + i * 56}" fill="#F7F9FC" font-family="Georgia, serif" font-size="48" font-weight="700">${escapeXml(line)}</text>`,
          )
          .join("\n");

        const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0B1F3A"/>
      <stop offset="100%" stop-color="#1F6FEB"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1080" cy="80" r="180" fill="#7FB0FF" fill-opacity="0.18"/>
  <circle cx="100" cy="560" r="140" fill="#F5A524" fill-opacity="0.16"/>
  <text x="64" y="96" fill="#7FB0FF" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="4">${escapeXml(BRAND_NAME.toUpperCase())}</text>
  ${textNodes}
  <text x="64" y="520" fill="#E8EEF8" font-family="Inter, Arial, sans-serif" font-size="24">${escapeXml(meta || "Verified global opportunity")}</text>
  <text x="64" y="570" fill="#7FB0FF" font-family="Inter, Arial, sans-serif" font-size="18">futurebridge.app</text>
</svg>`;

        return new Response(svg, {
          headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
