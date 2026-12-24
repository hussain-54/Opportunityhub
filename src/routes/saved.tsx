import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { fetchPublicCategories, fetchPublicOpportunitiesBySlugs } from "@/lib/public-content";
import type { Category, Opportunity } from "@/data/opportunities";
import { useAuth } from "@/lib/use-auth";
import { getLocalSavedSlugs } from "@/lib/bookmarks";
import { fetchCloudSavedSlugs } from "@/lib/public-actions";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/saved")({
  loader: async () => {
    const categories = await fetchPublicCategories();
    return { categories };
  },
  head: () => ({
    meta: [
      { title: pageTitle("Saved") },
      {
        name: "description",
        content: "Your saved scholarships, fellowships, and programs on FutureBridge.",
      },
      { property: "og:title", content: "Saved — FutureBridge" },
      { property: "og:url", content: absoluteUrl("/saved") },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/saved") }],
  }),
  component: SavedPage,
});

function SavedPage() {
  const { user } = useAuth();
  const { categories } = Route.useLoaderData() as { categories: Category[] };
  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const [slugs, setSlugs] = useState<string[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const local = getLocalSavedSlugs();
      if (user?.id) {
        try {
          const cloud = await fetchCloudSavedSlugs();
          if (!cancelled) setSlugs([...new Set([...local, ...cloud])]);
          return;
        } catch {
          /* fall through */
        }
      }
      if (!cancelled) setSlugs(local);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    let cancelled = false;
    if (slugs.length === 0) {
      setOpportunities([]);
      return;
    }
    void fetchPublicOpportunitiesBySlugs({ data: { slugs } })
      .then((rows) => {
        if (!cancelled) setOpportunities(rows ?? []);
      })
      .catch(() => {
        if (!cancelled) setOpportunities([]);
      });
    return () => {
      cancelled = true;
    };
  }, [slugs]);

  const saved = useMemo(
    () => opportunities.filter((o) => slugs.includes(o.slug)),
    [opportunities, slugs],
  );

  return (
    <SiteLayout>
      <section className="container-prose py-16 md:py-20">
        <p className="eyebrow text-bridge">Your list</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">
          Saved opportunities
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted">
          {user
            ? "Synced to your account when available, with local backups on this device."
            : "Saved on this device. Sign in with a staff account later to sync across browsers."}
        </p>
        {!user && (
          <Link
            to="/auth"
            className="mt-6 inline-flex rounded-xl border border-rule bg-surface px-5 py-3 text-sm font-semibold text-navy transition-colors hover:border-bridge"
          >
            Sign in to sync
          </Link>
        )}
      </section>

      <section className="container-prose pb-20">
        {saved.length === 0 ? (
          <div className="rounded-2xl border border-rule bg-surface p-16 text-center">
            <p className="font-display text-2xl text-navy">Nothing saved yet</p>
            <p className="mt-2 text-ink-muted">Bookmark opportunities from cards or detail pages.</p>
            <Link
              to="/opportunities"
              className="mt-6 inline-flex rounded-xl bg-bridge px-5 py-3 text-sm font-semibold text-white hover:bg-navy"
            >
              Browse opportunities
            </Link>
          </div>
        ) : (
          <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
            {saved.map((op) => (
              <OpportunityCard key={op.slug} opportunity={op} category={catMap[op.category]} />
            ))}
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
