import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle, BRAND_NAME } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/editorial-policy")({
  head: () => ({
    meta: [
      { title: pageTitle("Editorial policy") },
      {
        name: "description",
        content: `${BRAND_NAME} editorial standards for verifying opportunities and publishing original guidance.`,
      },
      { property: "og:url", content: absoluteUrl("/editorial-policy") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/editorial-policy") }],
  }),
  component: EditorialPolicyPage,
});

function EditorialPolicyPage() {
  return (
    <SiteLayout>
      <article className="container-prose max-w-3xl py-16">
        <p className="eyebrow text-bridge">Editorial policy</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-navy">How FutureBridge verifies and publishes</h1>
        <div className="mt-8 space-y-5 text-base leading-relaxed text-ink-muted">
          <p>
            FutureBridge publishes original summaries of scholarships, fellowships, jobs, grants, and related programs.
            Every listing should point readers to an official source.
          </p>
          <p>
            We do not invent deadlines, funding, or eligibility. If a detail is missing or unclear, we say so and link to
            the provider. Fully funded labels are used only when the official source supports that claim.
          </p>
          <p>
            Sponsored placements and affiliate links, when used, are labeled. Affiliate destinations are never presented
            as the official application link.
          </p>
          <p>
            Corrections can be sent through the contact page. Expired listings are flagged and archived according to
            publication settings.
          </p>
        </div>
      </article>
    </SiteLayout>
  );
}
