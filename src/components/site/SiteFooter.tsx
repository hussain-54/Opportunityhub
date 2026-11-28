import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { listCategories } from "@/lib/content";
import type { Category } from "@/data/opportunities";
import { BrandLogo } from "@/components/site/BrandLogo";
import { BRAND_COPYRIGHT, BRAND_JOURNAL, BRAND_SITE_DESCRIPTION } from "@/lib/brand";
import { useSiteSettings } from "@/lib/site-settings";

const companyLinks = [
  { to: "/about" as const, label: "About" },
  { to: "/submit" as const, label: "Submit opportunity" },
  { to: "/blog" as const, label: BRAND_JOURNAL },
  { to: "/deadlines" as const, label: "Deadlines" },
  { to: "/saved" as const, label: "Saved" },
  { to: "/subscribe" as const, label: "Newsletter" },
  { to: "/contact" as const, label: "Contact" },
];

const legalLinks = [
  { to: "/privacy" as const, label: "Privacy" },
  { to: "/terms" as const, label: "Terms" },
  { to: "/disclaimer" as const, label: "Disclaimer" },
  { to: "/cookies" as const, label: "Cookies" },
  { to: "/unsubscribe" as const, label: "Unsubscribe" },
];

const resourceLinks = [{ href: "/feed.xml", label: "RSS feed" }];

export function SiteFooter() {
  const [cats, setCats] = useState<Category[]>([]);
  const { settings } = useSiteSettings();
  useEffect(() => {
    listCategories()
      .then(setCats)
      .catch(() => setCats([]));
  }, []);

  const social = [
    { href: settings.social.twitter, label: "Twitter" },
    { href: settings.social.linkedin, label: "LinkedIn" },
    { href: settings.social.github, label: "GitHub" },
  ].filter((s) => s.href.trim());

  return (
    <footer className="mt-24 bg-navy text-white dark:bg-[#0B1F3A]">
      <div className="container-prose grid gap-12 py-16 md:grid-cols-4">
        <div className="md:col-span-2">
          <BrandLogo variant="dark" size="large" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">{settings.tagline}</p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/50">{BRAND_SITE_DESCRIPTION}</p>
          {social.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-4">
              {social.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[10px] font-bold uppercase tracking-widest text-white/60 transition-colors hover:text-sky"
                >
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>
        <div>
          <h4 className="eyebrow mb-5 text-white/50">Discover</h4>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/opportunities" className="text-white/75 transition-colors hover:text-sky">
                All opportunities
              </Link>
            </li>
            <li>
              <Link to="/region/$slug" params={{ slug: "europe" }} className="text-white/75 transition-colors hover:text-sky">
                Europe
              </Link>
            </li>
            <li>
              <Link to="/region/$slug" params={{ slug: "africa" }} className="text-white/75 transition-colors hover:text-sky">
                Africa
              </Link>
            </li>
            <li>
              <Link to="/region/$slug" params={{ slug: "asia" }} className="text-white/75 transition-colors hover:text-sky">
                Asia
              </Link>
            </li>
            {cats.slice(0, 6).map((c) => (
              <li key={c.slug}>
                <Link
                  to="/category/$slug"
                  params={{ slug: c.slug }}
                  className="text-white/75 transition-colors hover:text-sky"
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="eyebrow mb-5 text-white/50">Company</h4>
          <ul className="space-y-2.5 text-sm">
            {companyLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="text-white/75 transition-colors hover:text-sky">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-prose flex flex-col items-center justify-between gap-3 py-6 text-[11px] font-medium uppercase tracking-widest text-white/40 sm:flex-row">
          <span>
            © {new Date().getFullYear()} {settings.name || BRAND_COPYRIGHT}
          </span>
          <div className="flex flex-wrap justify-center gap-5">
            {legalLinks.map((l) => (
              <Link key={l.to} to={l.to} className="transition-colors hover:text-white">
                {l.label}
              </Link>
            ))}
            {resourceLinks.map((l) => (
              <a key={l.href} href={l.href} className="transition-colors hover:text-white">
                {l.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
