import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/LegalPage";
import { BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { getPublishedPage } from "@/lib/pages";

export const Route = createFileRoute("/privacy")({
  loader: async () => ({ cms: await getPublishedPage("privacy").catch(() => null) }),
  head: () => ({
    meta: [
      { title: pageTitle("Privacy Policy") },
      {
        name: "description",
        content: `How ${BRAND_NAME} collects, uses, and protects personal information including newsletter and submission data.`,
      },
      { property: "og:url", content: absoluteUrl("/privacy") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/privacy") }],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  const { cms } = Route.useLoaderData();
  return (
    <LegalPage fallbackTitle="Privacy Policy" cms={cms}>
      <p>
        {BRAND_NAME} provides opportunity discovery and editorial content. This policy describes how we handle
        personal data when you browse the site, subscribe to our newsletter, sign in as staff, or submit an
        opportunity for review.
      </p>
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-bold text-navy">Information we collect</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Newsletter:</strong> email and optional first name, stored in Supabase to operate the list.
          </li>
          <li>
            <strong>Submissions:</strong> form fields and contact email for editorial review.
          </li>
          <li>
            <strong>Staff accounts:</strong> credentials managed by Supabase Auth.
          </li>
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-bold text-navy">How we use information</h2>
        <p>
          We use data to deliver the newsletter, review submissions, secure admin access, and improve the
          platform. We do not sell personal information.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-bold text-navy">Contact</h2>
        <p>
          Privacy questions:{" "}
          <a href="mailto:privacy@futurebridge.app" className="text-bridge underline underline-offset-4">
            privacy@futurebridge.app
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
