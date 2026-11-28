import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: pageTitle("Security") },
      {
        name: "description",
        content: "Responsible disclosure policy for FutureBridge.",
      },
      { property: "og:url", content: absoluteUrl("/security") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/security") }],
  }),
  component: SecurityPage,
});

function SecurityPage() {
  return (
    <SiteLayout>
      <section className="container-prose py-16 md:py-20">
        <p className="eyebrow text-bridge">Trust</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-navy md:text-5xl">Security</h1>
        <p className="mt-4 max-w-2xl text-ink-muted">
          We welcome responsible disclosure of security issues. Please email{" "}
          <a className="text-bridge underline" href="mailto:security@futurebridge.app">
            security@futurebridge.app
          </a>{" "}
          with enough detail to reproduce the issue. Do not access other users&apos; data or disrupt
          the service while testing.
        </p>
        <p className="mt-4 max-w-2xl text-ink-muted">
          See also <Link to="/" className="text-bridge underline">futurebridge.app</Link> and{" "}
          <a className="text-bridge underline" href="/.well-known/security.txt">
            security.txt
          </a>
          .
        </p>
      </section>
    </SiteLayout>
  );
}
