import { useEffect, useState } from "react";
import { listPublicAds, trackAdClick } from "@/lib/public-ads";
import { sanitizeHtml } from "@/lib/sanitize-html";

type Ad = {
  id: string;
  title: string | null;
  image_url: string | null;
  target_url: string | null;
  html: string | null;
};

export function AdSlot({
  placement,
}: {
  placement: "home_top" | "sidebar" | "in-article" | "footer" | "leaderboard";
}) {
  const [ads, setAds] = useState<Ad[]>([]);

  useEffect(() => {
    void listPublicAds({ data: { placement } })
      .then((rows) => setAds((rows ?? []) as Ad[]))
      .catch(() => setAds([]));
  }, [placement]);

  if (ads.length === 0) return null;
  const ad = ads[0];

  return (
    <aside className="border border-rule bg-paper px-4 py-3" aria-label="Sponsored">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">Sponsored</p>
      {ad.html ? (
        <div className="text-sm text-ink" dangerouslySetInnerHTML={{ __html: sanitizeHtml(ad.html) }} />
      ) : (
        <a
          href={ad.target_url || "#"}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="block"
          onClick={() => {
            void trackAdClick({ data: { id: ad.id } });
          }}
        >
          {ad.image_url ? (
            <img src={ad.image_url} alt={ad.title || "Sponsored"} className="max-h-40 w-full object-contain" />
          ) : (
            <span className="text-sm font-semibold text-navy">{ad.title || "Sponsored placement"}</span>
          )}
        </a>
      )}
    </aside>
  );
}
