import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { Newsletter } from "@/components/site/Newsletter";
import { SectionHeader } from "@/components/site/home/SectionHeader";
import { CategoryBand } from "@/components/site/home/CategoryBand";
import { GuidelinesBand } from "@/components/site/home/GuidelinesBand";
import {
  listCategories,
  listOpportunities,
  listClosingSoon,
  listBlogPosts,
  buildCategoryMap,
} from "@/lib/content";
import { listRegions, listDegreeLevels } from "@/lib/taxonomy";
import type { Category, Opportunity, BlogPost } from "@/data/opportunities";
import type { Region, DegreeLevel } from "@/lib/taxonomy";
import {
  daysLeftLabel,
  formatListingTitle,
  isFullyFunded,
  countLiveFullyFundedScholarships,
} from "@/lib/listing-display";
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  BRAND_TAGLINE_ALT,
  BRAND_SITE_DESCRIPTION,
  BRAND_HERO_HEADLINE,
  BRAND_HERO_SUPPORT,
  pageTitle,
} from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

function byCategory(ops: Opportunity[], slug: string, limit = 6) {
  const funded = ops.filter((o) => o.category === slug && isFullyFunded(o));
  const pool = funded.length > 0 ? funded : ops.filter((o) => o.category === slug);
  return pool.slice(0, limit);
}

const CATEGORY_BROWSE = [
  { slug: "scholarships", label: "Scholarships" },
  { slug: "fellowships", label: "Fellowships" },
  { slug: "internships", label: "Internships" },
  { slug: "grants", label: "Grants" },
  { slug: "conferences", label: "Conferences" },
  { slug: "competitions", label: "Competitions" },
  { slug: "summer-programs", label: "Summer Programs" },
  { slug: "courses", label: "Free Online Courses" },
  { slug: "accelerators", label: "Accelerators" },
  { slug: "awards", label: "Awards" },
] as const;

export const Route = createFileRoute("/")({
  loader: async () => {
    // Degrade gracefully when Supabase/network is temporarily unavailable —
    // never turn a data outage into a blank HTTP 500 homepage.
    const [categories, all, closingSoon, regions, levels, posts] = await Promise.all([
      listCategories().catch(() => [] as Category[]),
      listOpportunities().catch(() => [] as Opportunity[]),
      listClosingSoon(8).catch(() => [] as Opportunity[]),
      listRegions().catch(() => [] as Region[]),
      listDegreeLevels().catch(() => [] as DegreeLevel[]),
      listBlogPosts({ limit: 6 }).catch(() => [] as BlogPost[]),
    ]);
    const fullyFunded = all.filter(isFullyFunded);
    const pool = fullyFunded.length > 0 ? fullyFunded : all;
    const scholarships = pool.filter((o) => o.category === "scholarships");
    const latestPool = scholarships.length > 0 ? scholarships : pool;
    const featuredFlagged = pool.filter((o) => o.featured);
    const featured =
      featuredFlagged.length >= 6
        ? featuredFlagged.slice(0, 8)
        : [...featuredFlagged, ...pool.filter((o) => !o.featured)].slice(0, 8);
    const latestAll = pool.slice(0, 9);

    return {
      categories,
      all,
      liveCount: countLiveFullyFundedScholarships(all),
      closingSoon,
      latest: latestAll,
      latestScholarships: latestPool.slice(0, 6),
      undergrad: byCategory(
        all.filter((o) => (o.degreeLevels ?? []).includes("bachelor") || (o.degreeLevelLabels ?? []).some((l) => /bachelor|undergrad/i.test(l))),
        "scholarships",
        4,
      ),
      masters: byCategory(
        all.filter((o) => (o.degreeLevels ?? []).includes("master") || (o.degreeLevelLabels ?? []).some((l) => /master/i.test(l))),
        "scholarships",
        4,
      ),
      phd: byCategory(
        all.filter((o) => (o.degreeLevels ?? []).includes("phd") || (o.degreeLevelLabels ?? []).some((l) => /phd|doctoral/i.test(l))),
        "scholarships",
        4,
      ),
      featured,
      regions,
      levels,
      posts,
      bandScholarships: byCategory(all, "scholarships"),
      bandFellowships: byCategory(all, "fellowships"),
      bandInternships: byCategory(all, "internships"),
      bandGrants: byCategory(all, "grants"),
      bandSummer: byCategory(all, "summer-programs"),
    };
  },
  head: () => ({
    meta: [
      { title: pageTitle("Fully Funded Scholarships") },
      { name: "description", content: BRAND_SITE_DESCRIPTION },
      { property: "og:title", content: `${BRAND_NAME} — ${BRAND_TAGLINE}` },
      { property: "og:description", content: BRAND_TAGLINE_ALT },
      { property: "og:url", content: absoluteUrl("/") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/") }],
  }),
  component: HomePage,
});

const heroChips: { label: string; search: Record<string, string | boolean | undefined> }[] = [
  { label: "Fully Funded", search: { fundingType: "fully_funded" } },
  { label: "Open Now", search: { fundingType: "fully_funded", status: "open" } },
  { label: "Scholarships", search: { fundingType: "fully_funded", category: "scholarships" } },
  { label: "Internships", search: { category: "internships" } },
  { label: "Fellowships", search: { category: "fellowships" } },
  { label: "PhD", search: { fundingType: "fully_funded", level: "phd" } },
  { label: "Undergraduate", search: { fundingType: "fully_funded", level: "bachelor" } },
];

function HomePage() {
  const navigate = useNavigate();
  const data = Route.useLoaderData() as {
    categories: Category[];
    all: Opportunity[];
    liveCount: number;
    closingSoon: Opportunity[];
    latest: Opportunity[];
    latestScholarships: Opportunity[];
    undergrad: Opportunity[];
    masters: Opportunity[];
    phd: Opportunity[];
    featured: Opportunity[];
    regions: Region[];
    levels: DegreeLevel[];
    posts: BlogPost[];
    bandScholarships: Opportunity[];
    bandFellowships: Opportunity[];
    bandInternships: Opportunity[];
    bandGrants: Opportunity[];
    bandSummer: Opportunity[];
  };
  const catMap = buildCategoryMap(data.categories);
  const dbSlugs = new Set(data.categories.map((c) => c.slug));
  const browseCats = CATEGORY_BROWSE.filter((c) => dbSlugs.has(c.slug) || ["scholarships", "fellowships", "internships", "grants"].includes(c.slug));
  const [query, setQuery] = useState("");

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    navigate({
      to: "/opportunities",
      search: { q: q || undefined, fundingType: "fully_funded", status: "open" },
    });
  }

  return (
    <SiteLayout>
      {/* A. Compact discovery hero */}
      <section className="border-b border-rule bg-[linear-gradient(180deg,color-mix(in_srgb,var(--bridge)_6%,var(--paper))_0%,var(--paper)_100%)]">
        <div className="container-prose py-8 md:py-10">
          <p className="eyebrow text-bridge">
            {BRAND_NAME} · {data.liveCount} fully funded{" "}
            {data.liveCount === 1 ? "listing" : "listings"} live
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-3xl font-bold tracking-tight text-navy md:text-4xl">
            {BRAND_HERO_HEADLINE}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-ink-muted md:text-lg">{BRAND_HERO_SUPPORT}</p>

          <form
            onSubmit={onSearch}
            className="mt-5 flex max-w-2xl flex-col gap-2 border border-rule bg-surface p-2 shadow-sm sm:flex-row sm:items-stretch"
          >
            <div className="flex flex-1 items-center gap-2 px-2">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by title, country, category, organization…"
                className="min-w-0 flex-1 py-2 text-sm outline-none placeholder:text-ink-muted/70"
                aria-label="Search opportunities"
              />
            </div>
            <button
              type="submit"
              className="rounded bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-bridge"
            >
              Search
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {heroChips.map((chip) => (
              <Link
                key={chip.label}
                to="/opportunities"
                search={chip.search}
                className="rounded border border-rule bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:border-bridge hover:text-bridge"
              >
                {chip.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Closing soon callout */}
      {data.closingSoon.length > 0 && (
        <section className="container-prose section-pad">
          <SectionHeader title="Closing soon" seeAllTo="/deadlines" seeAllLabel="All deadlines" />
          <ul className="divide-y divide-rule border border-rule bg-surface">
            {data.closingSoon.map((op) => {
              const levels = (op.degreeLevelLabels ?? op.degreeLevels ?? []).slice(0, 2).join(", ");
              return (
                <li key={op.slug}>
                  <Link
                    to="/opportunity/$slug"
                    params={{ slug: op.slug }}
                    className="grid gap-1 px-4 py-3 transition-colors hover:bg-paper sm:grid-cols-[1fr_auto_auto_auto] sm:items-center sm:gap-4"
                  >
                    <span className="font-semibold text-navy">{formatListingTitle(op)}</span>
                    <span className="text-sm text-ink-muted">{op.country || "—"}</span>
                    <span className="text-sm text-ink-muted">{levels || "—"}</span>
                    <span className="text-sm font-semibold text-amber">{daysLeftLabel(op)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* B. Latest opportunities */}
      {data.latest.length > 0 && (
        <section className="container-prose section-pad border-t border-rule">
          <SectionHeader
            title="Latest opportunities"
            seeAllTo="/opportunities"
            seeAllSearch={{ fundingType: "fully_funded", status: "open" }}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.latest.map((op) => (
              <OpportunityCard key={op.slug} opportunity={op} category={catMap[op.category]} showReadTime />
            ))}
          </div>
        </section>
      )}

      {/* C. Featured */}
      {data.featured.length > 0 && (
        <section className="container-prose section-pad border-t border-rule">
          <SectionHeader
            title="Featured & editor’s picks"
            seeAllTo="/opportunities"
            seeAllSearch={{ fundingType: "fully_funded" }}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.featured.map((op) => (
              <OpportunityCard
                key={op.slug}
                opportunity={op}
                variant="feature"
                category={catMap[op.category]}
                showReadTime
              />
            ))}
          </div>
        </section>
      )}

      {/* D. Browse by category */}
      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title="Browse by category" />
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {browseCats.map((c) => (
            <Link
              key={c.slug}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="border border-rule bg-surface px-3 py-3 text-sm font-semibold text-navy transition-colors hover:border-bridge hover:text-bridge"
            >
              {c.label}
            </Link>
          ))}
          <Link
            to="/opportunities"
            search={{ q: "united nations" }}
            className="border border-rule bg-surface px-3 py-3 text-sm font-semibold text-navy transition-colors hover:border-bridge hover:text-bridge"
          >
            United Nations
          </Link>
        </div>
      </section>

      {/* E. Browse by region */}
      {data.regions.length > 0 && (
        <section className="container-prose section-pad border-t border-rule">
          <SectionHeader title="Browse by region" />
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
            {data.regions
              .filter((r) => r.slug !== "global")
              .map((r) => (
                <Link
                  key={r.slug}
                  to="/region/$slug"
                  params={{ slug: r.slug }}
                  className="border border-rule bg-surface px-3 py-3 text-center text-sm font-semibold text-navy hover:border-bridge hover:text-bridge"
                >
                  {r.name}
                </Link>
              ))}
          </div>
        </section>
      )}

      {/* F. Scholarships editorial section */}
      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader
          title="Scholarships"
          seeAllTo="/category/$slug"
          seeAllParams={{ slug: "scholarships" }}
        />
        <div className="mb-6 flex flex-wrap gap-2">
          <Link
            to="/opportunities"
            search={{ category: "scholarships", fundingType: "fully_funded" }}
            className="rounded border border-rule px-3 py-1.5 text-xs font-semibold text-navy hover:border-bridge"
          >
            Fully funded
          </Link>
          <Link
            to="/opportunities"
            search={{ category: "scholarships", level: "bachelor", fundingType: "fully_funded" }}
            className="rounded border border-rule px-3 py-1.5 text-xs font-semibold text-navy hover:border-bridge"
          >
            Undergraduate
          </Link>
          <Link
            to="/opportunities"
            search={{ category: "scholarships", level: "master", fundingType: "fully_funded" }}
            className="rounded border border-rule px-3 py-1.5 text-xs font-semibold text-navy hover:border-bridge"
          >
            Master&apos;s
          </Link>
          <Link
            to="/opportunities"
            search={{ category: "scholarships", level: "phd", fundingType: "fully_funded" }}
            className="rounded border border-rule px-3 py-1.5 text-xs font-semibold text-navy hover:border-bridge"
          >
            PhD
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.latestScholarships.map((op) => (
            <OpportunityCard key={op.slug} opportunity={op} category={catMap[op.category]} />
          ))}
        </div>
      </section>

      {/* G. Fellowships & Internships */}
      <CategoryBand title="Fellowships" categorySlug="fellowships" items={data.bandFellowships} />
      <CategoryBand title="Internships" categorySlug="internships" items={data.bandInternships} reverse />
      <CategoryBand title="Grants" categorySlug="grants" items={data.bandGrants} />
      <CategoryBand title="Summer Programs" categorySlug="summer-programs" items={data.bandSummer} reverse />

      {/* Degree levels */}
      {data.levels.length > 0 && (
        <section className="container-prose section-pad border-t border-rule">
          <SectionHeader title="Browse by degree level" />
          <div className="flex flex-wrap gap-2">
            {data.levels.map((l) => (
              <Link
                key={l.slug}
                to="/opportunities"
                search={{ level: l.slug, fundingType: "fully_funded" }}
                className="rounded border border-rule bg-surface px-3 py-2 text-sm font-medium text-navy hover:border-bridge hover:text-bridge"
              >
                {l.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* H. Guidelines */}
      <GuidelinesBand posts={data.posts} />

      {/* I. Newsletter */}
      <section className="container-prose section-pad border-t border-rule">
        <Newsletter variant="banner" source="homepage" />
      </section>
    </SiteLayout>
  );
}
