import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { fetchPublicCategories } from "@/lib/public-content";
import type { Category } from "@/data/opportunities";
import { BrandLogo } from "@/components/site/BrandLogo";
import { Newsletter } from "@/components/site/Newsletter";
import { BRAND_COPYRIGHT, BRAND_SITE_DESCRIPTION } from "@/lib/brand";
import { useSiteSettings } from "@/lib/site-settings";

const opportunityLinks = [
  { to: "/opportunities" as const, label: "All opportunities", search: { fundingType: "fully_funded" as const } },
  { to: "/deadlines" as const, label: "Closing soon" },
  { to: "/category/$slug" as const, label: "Scholarships", params: { slug: "scholarships" } },
  { to: "/category/$slug" as const, label: "Fellowships", params: { slug: "fellowships" } },
  { to: "/category/$slug" as const, label: "Internships", params: { slug: "internships" } },
  { to: "/blog" as const, label: "Guidelines" },
];

const regionLinks = [
  { slug: "africa", label: "Africa" },
  { slug: "asia", label: "Asia" },
  { slug: "europe", label: "Europe" },
  { slug: "middle-east", label: "Middle East" },
  { slug: "north-america", label: "North America" },
  { slug: "latin-america", label: "Latin America" },
  { slug: "oceania", label: "Oceania" },
];

const aboutLinks = [
  { to: "/about" as const, label: "About" },
  { to: "/contact" as const, label: "Contact" },
  { to: "/privacy" as const, label: "Privacy Policy" },
  { to: "/terms" as const, label: "Terms" },
  { to: "/disclaimer" as const, label: "Disclaimer" },
  { to: "/cookies" as const, label: "Cookies" },
];

export function SiteFooter() {
  const [cats, setCats] = useState<Category[]>([]);
  const { settings } = useSiteSettings();
  useEffect(() => {
    fetchPublicCategories()
      .then(setCats)
      .catch(() => setCats([]));
  }, []);

  const social = [
    { href: settings.social.twitter, label: "Twitter" },
    { href: settings.social.linkedin, label: "LinkedIn" },
    { href: settings.social.github, label: "GitHub" },
  ].filter((s) => s.href.trim());

  return (
    <footer className="mt-10 border-t border-rule bg-navy text-white dark:bg-[#0B1F3A]">
      <div className="container-prose grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-6">
        <div className="sm:col-span-2 lg:col-span-2">
          <BrandLogo variant="dark" size="large" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
            {settings.tagline || BRAND_SITE_DESCRIPTION}
          </p>
          {social.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-3">
              {social.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold uppercase tracking-wide text-white/60 hover:text-sky"
                >
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>

        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-wide text-white/50">
            Opportunities
          </h4>
          <ul className="space-y-2 text-sm">
            {opportunityLinks.map((l) => (
              <li key={l.label}>
                {"params" in l && l.params ? (
                  <Link
                    to="/category/$slug"
                    params={l.params}
                    className="text-white/75 hover:text-sky"
                  >
                    {l.label}
                  </Link>
                ) : l.to === "/opportunities" ? (
                  <Link to="/opportunities" search={l.search} className="text-white/75 hover:text-sky">
                    {l.label}
                  </Link>
                ) : (
                  <Link to={l.to} className="text-white/75 hover:text-sky">
                    {l.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-wide text-white/50">
            Categories
          </h4>
          <ul className="space-y-2 text-sm">
            {cats.slice(0, 8).map((c) => (
              <li key={c.slug}>
                <Link
                  to="/category/$slug"
                  params={{ slug: c.slug }}
                  className="text-white/75 hover:text-sky"
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-wide text-white/50">
            Regions
          </h4>
          <ul className="space-y-2 text-sm">
            {regionLinks.map((r) => (
              <li key={r.slug}>
                <Link
                  to="/region/$slug"
                  params={{ slug: r.slug }}
                  className="text-white/75 hover:text-sky"
                >
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-semibold uppercase tracking-wide text-white/50">
            About
          </h4>
          <ul className="space-y-2 text-sm">
            {aboutLinks.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="text-white/75 hover:text-sky">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="container-prose border-t border-white/10 py-8">
        <h4 className="mb-3 text-xs font-semibold uppercase tracking-wide text-white/50">
          Newsletter
        </h4>
        <div className="max-w-xl rounded border border-white/15 bg-white/5 p-1 [&_.bg-navy]:bg-transparent [&_h3]:text-base [&_p]:text-white/70">
          <Newsletter variant="card" source="footer" />
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-prose flex flex-col items-start justify-between gap-3 py-5 text-xs text-white/40 sm:flex-row sm:items-center">
          <span>
            © {new Date().getFullYear()} {settings.name || BRAND_COPYRIGHT}
          </span>
          <div className="flex flex-wrap gap-4">
            <a href="/feed.xml" className="hover:text-white">
              RSS
            </a>
            <Link to="/unsubscribe" className="hover:text-white">
              Unsubscribe
            </Link>
            <Link to="/saved" className="hover:text-white">
              Saved
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
