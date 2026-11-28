import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { getOrganizationBySlug, listOpportunitiesByOrganization } from "@/lib/content";
import type { Opportunity } from "@/data/opportunities";
import { resolveImage } from "@/lib/images";

export const Route = createFileRoute("/organization/$slug")({
  loader: async ({ params }) => {
    const org = await getOrganizationBySlug(params.slug);
    if (!org) throw notFound();
    const opportunities = await listOpportunitiesByOrganization(org.id);
    return { org, opportunities };
  },
  head: ({ loaderData }) => {
    const org = loaderData?.org;
    const title = org ? pageTitle(org.name) : pageTitle("Organization");
    const description = org?.description || `Opportunities from ${org?.name ?? "this organization"} on FutureBridge.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: absoluteUrl(`/organization/${org?.slug ?? ""}`) },
      ],
      links: [{ rel: "canonical", href: absoluteUrl(`/organization/${org?.slug ?? ""}`) }],
    };
  },
  component: OrganizationPage,
});

function OrganizationPage() {
  const { org, opportunities: initial } = Route.useLoaderData();
  const [opportunities, setOpportunities] = useState<Opportunity[]>(initial);

  useEffect(() => {
    setOpportunities(initial);
  }, [initial]);

  return (
    <SiteLayout>
      <section className="border-b border-rule bg-paper">
        <div className="container-prose flex flex-col gap-6 py-14 md:flex-row md:items-start">
          {org.logoUrl ? (
            <img
              src={resolveImage(org.logoUrl)}
              alt=""
              className="h-20 w-20 border border-rule bg-white object-contain p-2"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center border border-rule bg-white font-display text-2xl font-bold text-navy">
              {org.name.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="eyebrow text-bridge">Organization</p>
            <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">
              {org.name}
            </h1>
            {org.country && <p className="mt-2 text-sm text-ink-muted">{org.country}</p>}
            {org.description && (
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">{org.description}</p>
            )}
            {org.websiteUrl && (
              <a
                href={org.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-bridge hover:underline"
              >
                Official website <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </section>

      <section className="container-prose py-14">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-navy">Opportunities</h2>
            <p className="mt-1 text-sm text-ink-muted">
              {opportunities.length
                ? `${opportunities.length} published listing${opportunities.length === 1 ? "" : "s"}`
                : "No published listings yet."}
            </p>
          </div>
          <Link
            to="/opportunities"
            className="font-mono text-[10px] font-bold uppercase tracking-widest text-bridge hover:underline"
          >
            Browse all
          </Link>
        </div>
        {opportunities.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {opportunities.map((op) => (
              <OpportunityCard key={op.slug} opportunity={op} />
            ))}
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
