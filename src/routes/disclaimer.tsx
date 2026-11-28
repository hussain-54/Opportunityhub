import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/LegalPage";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { getPublishedPage } from "@/lib/pages";

export const Route = createFileRoute("/disclaimer")({
  loader: async () => ({ cms: await getPublishedPage("disclaimer").catch(() => null) }),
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
  const { cms } = Route.useLoaderData();
  return (
    <LegalPage eyebrow="Legal" fallbackTitle="Disclaimer" cms={cms}>
      <p>
        {BRAND_NAME} aggregates publicly available opportunity information for discovery purposes. Always verify
        eligibility, deadlines, and application steps on the official source before applying. We do not guarantee
        funding outcomes and are not affiliated with every listed organization unless stated.
      </p>
    </LegalPage>
  );
}
