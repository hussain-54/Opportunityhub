import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { Newsletter } from "@/components/site/Newsletter";
import { EmptyState } from "@/components/site/EmptyState";
import { AdSlot } from "@/components/site/AdSlot";
import { SectionHeader } from "@/components/site/home/SectionHeader";
import { CategoryBand } from "@/components/site/home/CategoryBand";
import { GuidelinesBand } from "@/components/site/home/GuidelinesBand";
import {
  listCategories,
  listOpportunities,
  listClosingSoon,
  listBlogPosts,
  buildCategoryMap,
  countOpportunities,
  countOpportunitiesByRegion,
} from "@/lib/content";
import { listRegions, listDegreeLevels } from "@/lib/taxonomy";
import type { Category, Opportunity, BlogPost } from "@/data/opportunities";
import type { Region, DegreeLevel } from "@/lib/taxonomy";
import { daysLeftLabel, formatListingTitle } from "@/lib/listing-display";
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  BRAND_TAGLINE_ALT,
  BRAND_SITE_DESCRIPTION,
  BRAND_HERO_HEADLINE,
  BRAND_HERO_SUPPORT,
  BRAND_NEWS,
  pageTitle,
} from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/")({
  loader: async () => {
    const [
      categories,
      latest,
      featuredFlagged,
      closingSoon,
      regions,
      levels,
      news,
      guidelines,
      publishedCount,
      regionCounts,
      bandScholarships,
      bandFellowships,
      bandInternships,
      bandGrants,
      bandJobs,
    ] = await Promise.all([
      listCategories().catch(() => [] as Category[]),
      listOpportunities({ limit: 9 }).catch(() => [] as Opportunity[]),
      listOpportunities({ featured: true, limit: 8 }).catch(() => [] as Opportunity[]),
      listClosingSoon(8).catch(() => [] as Opportunity[]),
      listRegions().catch(() => [] as Region[]),
      listDegreeLevels().catch(() => [] as DegreeLevel[]),
      listBlogPosts({ limit: 8, kind: "news" }).catch(() => [] as BlogPost[]),
      listBlogPosts({ limit: 6, kind: "guidelines" }).catch(() => [] as BlogPost[]),
      countOpportunities().catch(() => 0),
      countOpportunitiesByRegion().catch(() => ({}) as Record<string, number>),
      listOpportunities({ category: "scholarships", limit: 6 }).catch(() => [] as Opportunity[]),
      listOpportunities({ category: "fellowships", limit: 6 }).catch(() => [] as Opportunity[]),
      listOpportunities({ category: "internships", limit: 6 }).catch(() => [] as Opportunity[]),
      listOpportunities({ category: "grants", limit: 6 }).catch(() => [] as Opportunity[]),
      listOpportunities({ category: "jobs", limit: 6 }).catch(() => [] as Opportunity[]),
    ]);
    const featured = featuredFlagged.length > 0 ? featuredFlagged : latest.slice(0, 8);
    return {
      categories,
      closingSoon,
      latest,
      featured,
      regions,
      levels,
      news,
      guidelines,
      regionCounts,
      publishedCount,
      bandScholarships,
      bandFellowships,
      bandInternships,
      bandGrants,
      bandJobs,
    };
  },
  head: () => ({
    meta: [
      { title: pageTitle("Opportunities") },
      { name: "description", content: BRAND_SITE_DESCRIPTION },
      { property: "og:title", content: `${BRAND_NAME} — ${BRAND_TAGLINE}` },
      { property: "og:description", content: BRAND_TAGLINE_ALT },
      { property: "og:url", content: absoluteUrl("/") },
      { property: "og:image", content: absoluteUrl("/brand/og-default.svg") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/") }],
  }),
  component: HomePage,
  errorComponent: () => (
    <div className="container-prose py-24 text-center text-danger">The homepage is temporarily unavailable.</div>
  ),
});

function HomePage() {
  const navigate = useNavigate();
  const data = Route.useLoaderData();
  const catMap = buildCategoryMap(data.categories);
  const [query, setQuery] = useState("");

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    navigate({
      to: "/search",
      search: { q: q || undefined, status: "open" },
    });
  }

  return (
    <SiteLayout>
      <section className="border-b border-rule bg-paper">
        <div className="container-prose py-8 md:py-10">
          <p className="eyebrow text-bridge">
            {BRAND_NAME} · {data.publishedCount} published {data.publishedCount === 1 ? "listing" : "listings"}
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
            <button type="submit" className="rounded bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-bridge">
              Search
            </button>
          </form>
        </div>
      </section>

      <section className="container-prose pt-8">
        <AdSlot placement="home_top" />
      </section>

      <section className="container-prose section-pad">
        <SectionHeader title="Closing soon" seeAllTo="/deadlines" seeAllLabel="All deadlines" />
        {data.closingSoon.length === 0 ? (
          <EmptyState
            title="No closing deadlines right now"
            body="When verified listings have upcoming deadlines, they will appear here."
          />
        ) : (
          <ul className="divide-y divide-rule border border-rule bg-surface">
            {data.closingSoon.map((op) => (
              <li key={op.slug}>
                <Link
                  to="/opportunity/$slug"
                  params={{ slug: op.slug }}
                  className="grid gap-1 px-4 py-3 transition-colors hover:bg-paper sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4"
                >
                  <span className="font-semibold text-navy">{formatListingTitle(op)}</span>
                  <span className="text-sm text-ink-muted">{op.country || "—"}</span>
                  <span className="text-sm font-semibold text-amber">{daysLeftLabel(op)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title="Latest opportunities" seeAllTo="/opportunities" />
        {data.latest.length === 0 ? (
          <EmptyState
            title="The catalogue is being prepared"
            body="Published opportunities will show here after editorial review. No placeholder listings are shown."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.latest.map((op) => (
              <OpportunityCard key={op.slug} opportunity={op} category={catMap[op.category]} showReadTime />
            ))}
          </div>
        )}
      </section>

      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title="Featured" seeAllTo="/opportunities" />
        {data.featured.length === 0 ? (
          <EmptyState title="No featured listings yet" body="Editors can feature verified opportunities from the admin console." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.featured.map((op) => (
              <OpportunityCard key={op.slug} opportunity={op} variant="feature" category={catMap[op.category]} />
            ))}
          </div>
        )}
      </section>

      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title="Browse by category" />
        {data.categories.length === 0 ? (
          <EmptyState title="Categories are not published yet" body="Browse paths will appear once the marketplace taxonomy is available." />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {data.categories.slice(0, 15).map((c) => (
              <Link
                key={c.slug}
                to="/category/$slug"
                params={{ slug: c.slug }}
                className="border border-rule bg-surface px-3 py-3 text-sm font-semibold text-navy transition-colors hover:border-bridge hover:text-bridge"
              >
                {c.label}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title="Browse by region" />
        {data.regions.length === 0 ? (
          <EmptyState title="Regions are not available yet" body="Regional browsing will appear when taxonomy data is loaded." />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4">
            {data.regions.map((r) => (
              <Link
                key={r.slug}
                to="/region/$slug"
                params={{ slug: r.slug }}
                className="border border-rule bg-surface px-3 py-3 text-sm font-semibold text-navy hover:border-bridge hover:text-bridge"
              >
                <span className="block">{r.slug === "global" ? "Worldwide" : r.name}</span>
                <span className="mt-1 block text-xs font-normal text-ink-muted">
                  {data.regionCounts[r.slug] ?? 0} {data.regionCounts[r.slug] === 1 ? "listing" : "listings"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <CategoryBand title="Scholarships" categorySlug="scholarships" items={data.bandScholarships} />
      <CategoryBand title="Fellowships" categorySlug="fellowships" items={data.bandFellowships} reverse />
      <CategoryBand title="Internships" categorySlug="internships" items={data.bandInternships} />
      <CategoryBand title="Grants" categorySlug="grants" items={data.bandGrants} reverse />
      <CategoryBand title="Jobs" categorySlug="jobs" items={data.bandJobs} />

      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title="Browse by degree level" />
        {data.levels.length === 0 ? (
          <EmptyState title="Degree levels are not published yet" body="Undergraduate, master’s, and doctoral browsing will appear when those levels are available." />
        ) : (
          <div className="flex flex-wrap gap-2">
            {data.levels.map((l) => (
              <Link
                key={l.slug}
                to="/degree/$slug"
                params={{ slug: l.slug }}
                className="rounded border border-rule bg-surface px-3 py-2 text-sm font-medium text-navy hover:border-bridge hover:text-bridge"
              >
                {l.name}
              </Link>
            ))}
          </div>
        )}
      </section>

      <GuidelinesBand posts={data.guidelines} />

      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title={BRAND_NEWS} seeAllHref="/blog" seeAllLabel="All news" />
        {data.news.length === 0 ? (
          <EmptyState title="No news articles yet" body="Original news and insights will appear here after publication." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.news.slice(0, 4).map((post) => (
              <article key={post.slug} className="border border-rule bg-surface p-4">
                <p className="eyebrow text-bridge">{post.category}</p>
                <h3 className="mt-2 font-semibold text-navy">
                  <Link to="/blog/$slug" params={{ slug: post.slug }} className="hover:text-bridge">
                    {post.title}
                  </Link>
                </h3>
                <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{post.excerpt}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="container-prose section-pad border-t border-rule">
        <Newsletter variant="banner" source="homepage" />
      </section>
    </SiteLayout>
  );
}
