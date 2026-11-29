import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { LatestStrip } from "./LatestStrip";
import { useSiteSettings } from "@/lib/site-settings";

export function SiteLayout({ children }: { children: ReactNode }) {
  const { settings } = useSiteSettings();

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>
      {settings.maintenance_mode && (
        <div className="bg-navy px-4 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-white">
          Maintenance mode is on — public content may be limited for crawlers.
        </div>
      )}
      <SiteHeader />
      <LatestStrip />
      <main id="main-content" className="flex-1" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
