import { useEffect, useState } from "react";
import { listActiveAds, type AdPlacement } from "@/lib/ops";
import { supabase } from "@/integrations/supabase/client";
import { sanitizeHtml } from "@/lib/sanitize-html";

interface Props {
  format?: AdPlacement;
  className?: string;
}

const sizes: Record<string, string> = {
  leaderboard: "aspect-[728/90] max-h-28",
  home_top: "aspect-[728/90] max-h-28",
  rectangle: "aspect-[300/250]",
  sidebar: "aspect-[300/250]",
  skyscraper: "aspect-[160/600]",
  "in-article": "aspect-[336/280]",
  footer: "aspect-[728/90] max-h-28",
};

type Ad = {
  id: string;
  title: string | null;
  image_url: string | null;
  target_url: string | null;
  html: string | null;
  impressions: number;
  clicks: number;
};

/**
 * Sponsored slot. Loads active ads from Supabase by placement; falls back to a
 * branded placeholder so layout size stays stable.
 */
export function AdSlot({ format = "rectangle", className = "" }: Props) {
  const [ad, setAd] = useState<Ad | null>(null);

  useEffect(() => {
    let cancelled = false;
    listActiveAds(format).then((rows) => {
      if (cancelled) return;
      const first = rows[0] as Ad | undefined;
      setAd(first ?? null);
      if (first?.id) {
        void supabase.rpc("track_ad", { p_id: first.id, p_kind: "impression" });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [format]);

  async function onClick() {
    if (!ad?.id) return;
    await supabase.rpc("track_ad", { p_id: ad.id, p_kind: "click" });
  }

  const sizeClass = sizes[format] ?? sizes.rectangle;

  return (
    <aside aria-label="Advertisement" className={className}>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-ink-muted/50">
          Advertisement
        </span>
      </div>
      {ad?.html ? (
        <div
          className={`${sizeClass} w-full overflow-hidden border border-rule bg-navy-soft`}
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(ad.html) }}
        />
      ) : ad?.image_url ? (
        <a
          href={ad.target_url || "#"}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={onClick}
          className={`${sizeClass} relative block w-full overflow-hidden border border-rule bg-navy-soft`}
        >
          <img src={ad.image_url} alt={ad.title || "Advertisement"} className="h-full w-full object-cover" />
        </a>
      ) : (
        <div className={`${sizeClass} grid w-full place-items-center border border-rule bg-navy-soft`} data-ad-slot={format}>
          <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted/40">
            Sponsor your message here
          </span>
        </div>
      )}
    </aside>
  );
}
