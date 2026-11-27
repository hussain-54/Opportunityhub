import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/cookies")({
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
  return (
    <SiteLayout>
      <article className="container-prose max-w-3xl py-20">
        <h1 className="font-display text-4xl font-bold tracking-tight text-navy">Cookies</h1>
        <p className="mt-6 text-ink-muted leading-relaxed">
          {BRAND_NAME} uses essential cookies and local storage for authentication session handling and theme
          preference. We avoid invasive tracking. Analytics events are privacy-friendly and aggregated. You can
          clear site data in your browser at any time.
        </p>
      </article>
    </SiteLayout>
  );
}
