import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink, MapPin, Calendar, Coins, Building2, CheckCircle2, BadgeCheck, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Newsletter } from "@/components/site/Newsletter";
import { OpportunityCard } from "@/components/site/OpportunityCard";
import { SaveButton } from "@/components/site/SaveButton";
import { getOpportunityBySlug, listOpportunities, getCategoryBySlug } from "@/lib/content";
import type { Category, Opportunity } from "@/data/opportunities";
import { formatDate } from "@/lib/format";
import { DeadlineChip } from "@/components/site/DeadlineChip";
import { getDeadlineStatus } from "@/lib/opportunity-status";
import { fundingTypeLabel } from "@/lib/funding";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { submitListingReport, trackOpportunityEvent } from "@/lib/public-actions";
import { opportunityJsonLd } from "@/lib/opportunity-schema";
import { AdSlot } from "@/components/site/AdSlot";

export const Route = createFileRoute("/opportunity/$slug")({
  loader: async ({ params }) => {
    const op = await getOpportunityBySlug(params.slug);
    if (!op) throw notFound();
    const [cat, sameCat] = await Promise.all([
      getCategoryBySlug(op.category),
      listOpportunities({ category: op.category, limit: 4 }),
    ]);
    const related = sameCat.filter((o) => o.slug !== op.slug).slice(0, 3);
    return { op, cat, related };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: pageTitle("Opportunity") }] };
    const { op, cat } = loaderData;
    return {
      meta: [
        { title: pageTitle(op.title) },
        { name: "description", content: op.excerpt },
        { property: "og:title", content: op.title },
        { property: "og:description", content: op.excerpt },
        { property: "og:type", content: "article" },
        { property: "og:url", content: absoluteUrl(`/opportunity/${params.slug}`) },
        {
          property: "og:image",
          content: op.image || absoluteUrl(`/api/og/${params.slug}`),
        },
        {
          name: "twitter:image",
          content: op.image || absoluteUrl(`/api/og/${params.slug}`),
        },
        { name: "twitter:title", content: op.title },
        { name: "twitter:description", content: op.excerpt },
        ...(cat ? [{ name: "article:section", content: cat.label }] : []),
      ],
      links: [{ rel: "canonical", href: absoluteUrl(`/opportunity/${params.slug}`) }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(opportunityJsonLd(op, params.slug)),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
              {
                "@type": "ListItem",
                position: 2,
                name: cat?.label ?? op.category,
                item: absoluteUrl(`/category/${op.category}`),
              },
              {
                "@type": "ListItem",
                position: 3,
                name: op.title,
                item: absoluteUrl(`/opportunity/${params.slug}`),
              },
            ],
          }),
        },
      ],
    };
  },
  component: OpportunityDetail,
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-prose py-32 text-center">
        <h1 className="font-serif text-4xl text-navy">Opportunity not found</h1>
        <Link to="/opportunities" className="mt-6 inline-flex bg-navy px-5 py-3 text-xs font-mono font-bold uppercase tracking-widest text-white hover:bg-orange transition-colors">
          Browse all opportunities
        </Link>
      </div>
    </SiteLayout>
  ),
  errorComponent: ({ error }) => (
    <SiteLayout>
      <div className="container-prose py-32 text-center">
        <p className="text-danger">{error instanceof Error ? error.message : "Something went wrong."}</p>
      </div>
    </SiteLayout>
  ),
});

function OpportunityDetail() {
  const { op, cat, related } = Route.useLoaderData() as { op: Opportunity; cat: Category | null; related: Opportunity[] };
  const catLabel = cat?.label ?? op.category;
  const deadlineStatus = getDeadlineStatus(op.deadline);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportBusy, setReportBusy] = useState(false);

  useEffect(() => {
    void trackOpportunityEvent({ data: { slug: op.slug, type: "view" } });
  }, [op.slug]);

  async function submitReport(e: FormEvent) {
    e.preventDefault();
    if (!reportReason.trim()) {
      toast.error("Please describe the issue.");
      return;
    }
    setReportBusy(true);
    try {
      const result = await submitListingReport({
        data: {
          slug: op.slug,
          reason: reportReason.trim(),
          details: reportDetails.trim() || null,
        },
      });
      if (!result.ok) throw new Error(result.error);
      toast.success("Thanks — we received your report.");
      setReportOpen(false);
      setReportReason("");
      setReportDetails("");
    } catch (err: any) {
      toast.error(err?.message ?? "Could not send report.");
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <SiteLayout>
      <article>
        <header className="container-prose pt-12 pb-10">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70 mb-6">
            <Link to="/" className="hover:text-navy">Home</Link>
            <span>/</span>
            <Link to="/category/$slug" params={{ slug: op.category }} className="hover:text-navy">{catLabel}</Link>
            <span>/</span>
            <span className="text-navy">Opportunity</span>
          </nav>

          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="bg-bridge px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
              {catLabel}
            </span>
            {op.isSponsored ? (
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                Sponsored{op.sponsorName ? ` · ${op.sponsorName}` : ""}
              </span>
            ) : null}
            {op.fundingType === "fully_funded" && op.verified ? (
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-success">
                Fully funded
              </span>
            ) : op.fundingType && op.fundingType !== "unspecified" ? (
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                {fundingTypeLabel(op.fundingType)}
              </span>
            ) : null}
            {op.verified && (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--success,#12B981)]">
                <BadgeCheck className="h-3.5 w-3.5" /> Verified
              </span>
            )}
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
              {op.country}
            </span>
            <DeadlineChip
              deadline={op.deadline}
              rolling={op.deadlineIsRolling}
              confidence={op.deadlineConfidence}
              note={op.deadlineNote}
            />
            <SaveButton slug={op.slug} size="md" />
          </div>

          {op.officialUrlIsPlaceholder && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
              data-testid="placeholder-url-banner"
            >
              <strong className="font-semibold">Official link needs confirmation.</strong> The listed
              URL may be a placeholder — verify on the organisation site before applying.
              {op.sourceUrl ? (
                <>
                  {" "}
                  <a
                    href={op.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline underline-offset-2"
                  >
                    View source
                  </a>
                </>
              ) : null}
            </div>
          )}
          {!op.officialUrlIsPlaceholder && op.needsVerification && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-rule bg-paper px-4 py-3 text-sm text-ink-muted"
              data-testid="needs-verification-banner"
            >
              This listing has not been fully verified yet. Confirm deadlines and eligibility on the
              official page before you apply.
            </div>
          )}
          {deadlineStatus === "closed" && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-rule bg-ink-muted/10 px-4 py-3 text-sm text-ink-muted"
              data-testid="expired-banner"
            >
              <strong className="font-semibold text-navy">Expired.</strong> The application deadline
              has passed. You can still review the programme details for next cycle planning.
            </div>
          )}

          <h1 className="max-w-4xl text-balance font-display text-4xl font-bold leading-[1.1] text-navy md:text-6xl">
            {op.title}
          </h1>
          <p className="mt-5 max-w-3xl text-xl leading-relaxed text-ink-muted">{op.excerpt}</p>
          {op.eligibilitySummary && (
            <p className="mt-3 max-w-3xl text-base text-navy/80">{op.eligibilitySummary}</p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-4 font-mono text-[11px] uppercase tracking-widest text-ink-muted/70">
            <span>Published {formatDate(op.publishedAt)}</span>
            <span>·</span>
            <span>{op.readingMinutes} min read</span>
            <span>·</span>
            <ShareLinks title={op.title} path={`/opportunity/${op.slug}`} />
          </div>
        </header>

        <div className="container-prose">
          <div className="aspect-[16/7] overflow-hidden bg-navy-soft">
            <img src={op.image} alt={op.title} className="h-full w-full object-cover" />
          </div>
        </div>

        <div className="container-prose mt-12 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-12 pb-20">
          <div>
            <div className="mb-10 rounded-2xl border border-rule bg-surface p-6">
              <h2 className="eyebrow mb-5 text-ink-muted/70">Quick facts</h2>
              <dl className="grid grid-cols-2 gap-6 md:grid-cols-4">
                <Fact
                  icon={<Coins className="h-4 w-4" />}
                  label="Funding"
                  value={
                    op.fundingAmount ??
                    (op.fundingType && op.fundingType !== "unspecified"
                      ? fundingTypeLabel(op.fundingType)
                      : op.funding)
                  }
                />
                <Fact icon={<MapPin className="h-4 w-4" />} label="Location" value={op.country} />
                <Fact
                  icon={<Calendar className="h-4 w-4" />}
                  label="Deadline"
                  value={
                    op.deadlineIsRolling ? "Rolling" : op.deadline ? formatDate(op.deadline) : "TBA"
                  }
                />
                <Fact
                  icon={<Building2 className="h-4 w-4" />}
                  label="Organizer"
                  value={
                    op.organizationSlug ? (
                      <Link
                        to="/organization/$slug"
                        params={{ slug: op.organizationSlug }}
                        className="hover:text-bridge hover:underline"
                      >
                        {op.organizationName || op.organizer}
                      </Link>
                    ) : (
                      op.organizer
                    )
                  }
                />
                {(op.degreeLevelLabels?.length || op.degreeLevels?.length) && (
                  <Fact
                    icon={<GraduationCap className="h-4 w-4" />}
                    label="Level"
                    value={(op.degreeLevelLabels ?? op.degreeLevels ?? []).join(", ")}
                  />
                )}
              </dl>
            </div>

            {op.contentHtml ? (
              <Section title="Overview">
                <div
                  className="prose prose-lg max-w-none text-ink-muted [&_a]:text-bridge [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(op.contentHtml) }}
                />
              </Section>
            ) : (
              op.overview.length > 0 && (
                <Section title="Overview">
                  {op.overview.map((p, i) => (
                    <p key={i} className="mb-4 text-lg leading-relaxed text-ink-muted">
                      {p}
                    </p>
                  ))}
                </Section>
              )
            )}

            {op.benefits.length > 0 && (
              <Section title="Benefits"><BulletList items={op.benefits} /></Section>
            )}

            {op.eligibility.length > 0 && (
              <Section title="Eligibility"><BulletList items={op.eligibility} /></Section>
            )}

            {op.documents.length > 0 && (
              <Section title="Required documents"><BulletList items={op.documents} /></Section>
            )}

            {op.process.length > 0 && (
              <Section title="Application process">
                <ol className="space-y-4 text-ink-muted">
                  {op.process.map((step, i) => (
                    <li key={i} className="grid grid-cols-[40px_1fr] gap-4">
                      <span className="font-serif text-3xl italic font-black text-bridge leading-none">{i + 1}</span>
                      <span className="leading-relaxed text-lg pt-1">{step}</span>
                    </li>
                  ))}
                </ol>
              </Section>
            )}

            <Section title="Important dates">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="border border-rule bg-surface px-4 py-3">
                  <dt className="eyebrow text-ink-muted">Published</dt>
                  <dd className="mt-1 font-semibold text-navy">{formatDate(op.publishedAt)}</dd>
                </div>
                <div className="border border-rule bg-surface px-4 py-3">
                  <dt className="eyebrow text-ink-muted">Application deadline</dt>
                  <dd className="mt-1 font-semibold text-navy">
                    {op.deadlineIsRolling ? "Rolling" : op.deadline ? formatDate(op.deadline) : "To be announced"}
                  </dd>
                </div>
                {op.deadlineNote ? (
                  <div className="border border-rule bg-surface px-4 py-3 sm:col-span-2">
                    <dt className="eyebrow text-ink-muted">Deadline note</dt>
                    <dd className="mt-1 text-sm text-ink-muted">{op.deadlineNote}</dd>
                  </div>
                ) : null}
              </dl>
            </Section>

            <p className="mt-8 rounded-2xl border border-rule bg-paper p-4 text-sm text-ink-muted">
              Editorial summary compiled by FutureBridge. Always confirm eligibility, deadlines, and requirements on the
              official provider site before applying.
            </p>

            <div className="mt-6">
              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="text-sm font-semibold text-bridge hover:underline"
              >
                Report an issue with this listing
              </button>
              {reportOpen && (
                <form onSubmit={submitReport} className="mt-3 space-y-3 rounded-2xl border border-rule bg-surface p-4">
                  <input
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="What's wrong? (deadline, link, eligibility…)"
                    className="w-full rounded-xl border border-rule px-3 py-2 text-sm"
                    required
                  />
                  <textarea
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Optional details"
                    rows={3}
                    className="w-full rounded-xl border border-rule px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={reportBusy}
                    className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-bridge disabled:opacity-60"
                  >
                    {reportBusy ? "Sending…" : "Submit report"}
                  </button>
                </form>
              )}
            </div>

            {op.faqs && op.faqs.length > 0 && (
              <Section title="FAQ">
                <div className="space-y-3">
                  {op.faqs.map((faq, i) => (
                    <details
                      key={i}
                      className="group rounded-2xl border border-rule bg-surface px-4 py-3 open:bg-paper"
                    >
                      <summary className="cursor-pointer list-none font-semibold text-navy marker:content-none">
                        {faq.question}
                      </summary>
                      <p className="mt-2 text-base leading-relaxed text-ink-muted">{faq.answer}</p>
                    </details>
                  ))}
                </div>
              </Section>
            )}

            <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t-2 border-navy pt-8 sm:flex-row sm:items-center">
              <div>
                <span className="eyebrow text-ink-muted/70">
                  {deadlineStatus === "closed" ? "Deadline passed" : "Ready to apply?"}
                </span>
                <p className="mt-1 font-display text-2xl font-bold text-navy">
                  Visit the official portal for {op.organizer}.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {op.applicationUrl ? (
                  <a
                    href={op.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void trackOpportunityEvent({
                        data: {
                          slug: op.slug,
                          type: "apply_click",
                          meta: { href: op.applicationUrl },
                        },
                      });
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-bridge px-6 py-4 font-mono text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-navy"
                  >
                    {deadlineStatus === "closed" ? "Application page" : "Apply now"}{" "}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                ) : null}
                {op.officialUrl ? (
                  <a
                    href={op.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void trackOpportunityEvent({
                        data: {
                          slug: op.slug,
                          type: "apply_click",
                          meta: { href: op.officialUrl },
                        },
                      });
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-navy px-6 py-4 font-mono text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-bridge"
                  >
                    {op.applicationUrl
                      ? "Official site"
                      : deadlineStatus === "closed"
                        ? "View official page"
                        : "Apply now"}{" "}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                ) : null}
              </div>
            </div>
          </div>

          <aside className="space-y-10 lg:sticky lg:top-24 lg:self-start">
            <div className="border border-rule bg-surface p-5">
              <p className="eyebrow text-ink-muted">Official links</p>
              <div className="mt-3 flex flex-col gap-2">
                {op.applicationUrl ? (
                  <a
                    href={op.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-bridge px-4 py-3 text-xs font-bold uppercase tracking-widest text-white hover:bg-navy"
                  >
                    Apply now <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
                {op.officialUrl ? (
                  <a
                    href={op.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 border border-navy px-4 py-3 text-xs font-bold uppercase tracking-widest text-navy hover:bg-navy hover:text-white"
                  >
                    Official source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
                {op.sourceUrl && op.sourceUrl !== op.officialUrl ? (
                  <a
                    href={op.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 border border-rule px-4 py-3 text-xs font-bold uppercase tracking-widest text-navy hover:border-navy"
                  >
                    Verification source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
                {!op.applicationUrl && !op.officialUrl ? (
                  <p className="text-sm text-ink-muted">Official links will appear when confirmed by editors.</p>
                ) : null}
                {op.verifiedAt ? (
                  <p className="text-xs text-ink-muted">Last verified {formatDate(op.verifiedAt)}</p>
                ) : null}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-rule pt-4">
                <SaveButton slug={op.slug} size="md" />
                <ShareLinks title={op.title} path={`/opportunity/${op.slug}`} />
              </div>
            </div>
            <AdSlot placement="sidebar" />
            {op.isAffiliate && op.affiliateDisclosure ? (
              <p className="border border-rule bg-paper p-4 text-xs text-ink-muted">{op.affiliateDisclosure}</p>
            ) : null}
            <div>
              <h3 className="eyebrow text-ink-muted/70 mb-4 border-b border-rule pb-3">More in {catLabel}</h3>
              <ul className="space-y-5">
                {related.length === 0 && <li className="text-sm text-ink-muted">No related opportunities yet.</li>}
                {related.map((r, i) => (
                  <li key={r.slug} className="flex gap-3">
                    <span className="font-serif text-2xl font-black italic text-navy/10 leading-none">{String(i + 1).padStart(2, "0")}</span>
                    <Link to="/opportunity/$slug" params={{ slug: r.slug }} className="text-sm font-bold leading-snug text-navy hover:text-bridge">{r.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <Newsletter variant="card" />
          </aside>
        </div>
      </article>

      {related.length > 0 && (
        <section className="container-prose py-16 border-t border-rule">
          <span className="eyebrow text-bridge">Keep exploring</span>
          <h2 className="mt-2 mb-10 font-serif text-3xl md:text-4xl font-bold text-navy">Related opportunities</h2>
          <div className="grid gap-10 md:grid-cols-3">
            {related.map((r) => (
              <OpportunityCard key={r.slug} opportunity={r} category={cat ?? undefined} />
            ))}
          </div>
        </section>
      )}
    </SiteLayout>
  );
}

function ShareLinks({ title, path }: { title: string; path: string }) {
  const url = absoluteUrl(path);
  const encoded = encodeURIComponent(url);
  const text = encodeURIComponent(title);
  return (
    <span className="inline-flex items-center gap-2 normal-case tracking-normal">
      <a
        href={`https://twitter.com/intent/tweet?url=${encoded}&text=${text}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-ink-muted hover:text-bridge"
      >
        Share
      </a>
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-ink-muted hover:text-bridge"
      >
        LinkedIn
      </a>
      <a
        href={`mailto:?subject=${text}&body=${encoded}`}
        className="text-ink-muted hover:text-bridge"
      >
        Email
      </a>
    </span>
  );
}

function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-bridge mb-2">{icon}</div>
      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70 block">{label}</span>
      <span className="mt-1 block font-serif text-base font-bold text-navy leading-tight">{value}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="font-serif text-2xl md:text-3xl font-bold text-navy mb-5 border-l-4 border-bridge pl-4">{title}</h2>
      {children}
    </section>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={i} className="grid grid-cols-[20px_1fr] gap-3 text-ink-muted text-lg leading-relaxed">
          <CheckCircle2 className="h-5 w-5 text-bridge mt-1" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
