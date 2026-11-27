import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle, BRAND_NAME } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: pageTitle("Contact") },
      {
        name: "description",
        content: `Contact the ${BRAND_NAME} team about partnerships, corrections, or press.`,
      },
      { property: "og:url", content: absoluteUrl("/contact") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/contact") }],
  }),
  component: ContactPage,
});

function ContactPage() {
  return (
    <SiteLayout>
      <section className="container-prose py-20">
        <p className="eyebrow text-bridge">Support</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-5xl">
          Contact
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-muted">
          For corrections, partnership inquiries, or media requests, email{" "}
          <a className="font-medium text-bridge underline-offset-2 hover:underline" href="mailto:hello@futurebridge.app">
            hello@futurebridge.app
          </a>
          . A full contact form ships with Phase 5.
        </p>
      </section>
    </SiteLayout>
  );
}
