import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/disclaimer")({
  head: () => ({
    meta: [
      { title: pageTitle("Disclaimer") },
      { name: "description", content: `${BRAND_NAME} disclaimer for opportunity listings and third-party links.` },
      { property: "og:url", content: absoluteUrl("/disclaimer") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/disclaimer") }],
  }),
  component: DisclaimerPage,
});

function DisclaimerPage() {
  return (
    <SiteLayout>
      <article className="container-prose max-w-3xl py-20 prose-headings:font-display">
        <h1 className="font-display text-4xl font-bold tracking-tight text-navy">Disclaimer</h1>
        <p className="mt-6 text-ink-muted leading-relaxed">
          {BRAND_NAME} aggregates publicly available opportunity information for discovery purposes. Always
          verify eligibility, deadlines, and application steps on the official source before applying. We do
          not guarantee funding outcomes and are not affiliated with every listed organization unless stated.
        </p>
      </article>
    </SiteLayout>
  );
}
