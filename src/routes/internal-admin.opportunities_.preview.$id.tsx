import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { loadOpportunityPreview } from "@/lib/admin-opportunity-fns";
import { publicAdminHref } from "@/lib/admin-href";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { isPubliclyVisible } from "@/lib/opportunity-admin";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";

export const Route = createFileRoute("/internal-admin/opportunities_/preview/$id")({
  component: AdminOpportunityPreview,
});

type PreviewRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  imageUrl: string | null;
  category_slug: string;
  country: string | null;
  deadline: string | null;
  start_date: string | null;
  deadline_is_rolling: boolean;
  funding: string | null;
  organizer: string | null;
  official_url: string | null;
  application_url: string | null;
  eligibility: string[] | null;
  documents: string[] | null;
  content_html: string | null;
  published: boolean;
  status: string;
};

function AdminOpportunityPreview() {
  const { id } = Route.useParams();
  const [row, setRow] = useState<PreviewRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void loadOpportunityPreview({ data: { id } })
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setMissing(true);
          setRow(null);
          return;
        }
        setRow(data as PreviewRow);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Could not load preview.");
          setMissing(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) return <AdminListSkeleton rows={6} />;
  if (missing || !row) {
    return (
      <div>
        <h2 className="font-display text-2xl font-bold text-navy">Preview unavailable</h2>
        <p className="mt-2 text-ink-muted">This listing could not be loaded.</p>
        <a
          href={publicAdminHref("opportunities")}
          className="mt-4 inline-block text-bridge hover:underline"
        >
          Back to opportunities
        </a>
      </div>
    );
  }

  const publicVisible = isPubliclyVisible(row);

  return (
    <article className="space-y-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        Admin preview.{" "}
        {publicVisible
          ? "This listing is currently public."
          : "This listing is hidden from the public site."}{" "}
        Public pages still require a published listing.
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
            {row.status} · {row.category_slug}
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-navy">{row.title}</h2>
        </div>
        <a
          href={publicAdminHref("opportunities")}
          className="font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:text-bridge"
        >
          Back
        </a>
      </div>
      {row.imageUrl ? (
        <img src={row.imageUrl} alt="" className="max-h-72 w-full rounded-xl object-cover" />
      ) : null}
      {row.excerpt ? <p className="text-lg text-ink-muted">{row.excerpt}</p> : null}
      <dl className="grid gap-3 text-sm md:grid-cols-2">
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
            Country
          </dt>
          <dd>{row.country || "—"}</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
            Deadline
          </dt>
          <dd>{row.deadline_is_rolling ? "Rolling" : row.deadline || "—"}</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
            Opening date
          </dt>
          <dd>{row.start_date || "—"}</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
            Funding
          </dt>
          <dd>{row.funding || "—"}</dd>
        </div>
      </dl>
      {row.content_html ? (
        <div
          className="prose max-w-none"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(row.content_html) }}
        />
      ) : null}
      {(row.eligibility ?? []).length > 0 && (
        <section>
          <h3 className="font-display text-lg font-bold text-navy">Eligibility</h3>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {row.eligibility!.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
      {(row.documents ?? []).length > 0 && (
        <section>
          <h3 className="font-display text-lg font-bold text-navy">Documents</h3>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {row.documents!.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap gap-3 text-sm">
        {row.official_url ? (
          <a
            href={row.official_url}
            className="text-bridge hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Official URL
          </a>
        ) : null}
        {row.application_url ? (
          <a
            href={row.application_url}
            className="text-bridge hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Application URL
          </a>
        ) : null}
        {publicVisible ? (
          <a
            href={`/opportunity/${row.slug}`}
            className="text-bridge hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Public page
          </a>
        ) : null}
      </div>
    </article>
  );
}
