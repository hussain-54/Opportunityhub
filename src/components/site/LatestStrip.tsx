import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { fetchLatestFullyFunded } from "@/lib/public-content";
import { formatListingTitle } from "@/lib/listing-display";
import { formatDate } from "@/lib/format";
import type { Opportunity } from "@/data/opportunities";

export function LatestStrip() {
  const [items, setItems] = useState<Opportunity[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchLatestFullyFunded({ data: { limit: 6 } })
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="border-b border-rule bg-surface">
      <div className="container-prose flex items-center gap-3 py-2">
        <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-bridge">
          Latest
        </span>
        <div className="flex min-w-0 flex-1 gap-4 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((op) => (
            <Link
              key={op.slug}
              to="/opportunity/$slug"
              params={{ slug: op.slug }}
              className="flex shrink-0 items-baseline gap-2 text-sm text-ink hover:text-bridge"
            >
              <span className="max-w-[220px] truncate font-medium md:max-w-[280px]">
                {formatListingTitle(op)}
              </span>
              <time className="shrink-0 text-xs text-ink-muted" dateTime={op.publishedAt}>
                {formatDate(op.publishedAt, { month: "short", day: "numeric" })}
              </time>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
