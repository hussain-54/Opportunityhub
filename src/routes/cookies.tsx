import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/LegalPage";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { getPublishedPage } from "@/lib/pages";

export const Route = createFileRoute("/cookies")({
  loader: async () => ({ cms: await getPublishedPage("cookies").catch(() => null) }),
  head: () => ({
    meta: [
      { title: pageTitle("Cookies") },
      { name: "description", content: `How ${BRAND_NAME} uses cookies and similar technologies.` },
      { property: "og:url", content: absoluteUrl("/cookies") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/cookies") }],
  }),
  component: CookiesPage,
});

function CookiesPage() {
  const { cms } = Route.useLoaderData();
  return (
    <LegalPage eyebrow="Legal" fallbackTitle="Cookies" cms={cms}>
      <p>
        {BRAND_NAME} uses essential cookies and local storage for authentication session handling and theme preference.
        We avoid invasive tracking. Analytics events are privacy-friendly and aggregated. You can clear site data in
        your browser at any time.
      </p>
    </LegalPage>
  );
}
