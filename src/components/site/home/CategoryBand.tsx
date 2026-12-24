import { Link } from "@tanstack/react-router";
import type { Opportunity } from "@/data/opportunities";
import { SectionHeader } from "@/components/site/home/SectionHeader";
import { EmptyState } from "@/components/site/EmptyState";
import {
  formatListingTitle,
  listingImage,
  organizationLabel,
} from "@/lib/listing-display";
import { formatDate } from "@/lib/format";

type Props = {
  title: string;
  categorySlug: string;
  items: Opportunity[];
  /** When true, featured card sits on the right */
  reverse?: boolean;
};

export function CategoryBand({ title, categorySlug, items, reverse = false }: Props) {
  if (items.length === 0) {
    return (
      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title={title} seeAllTo="/category/$slug" seeAllParams={{ slug: categorySlug }} />
        <EmptyState
          title={`No published ${title.toLowerCase()} yet`}
          body="Verified listings will appear here after editorial review."
        />
      </section>
    );
  }
  const [featured, ...rest] = items;
  const list = rest.slice(0, 5);

  return (
    <section className="container-prose section-pad border-t border-rule">
      <SectionHeader
        title={title}
        seeAllTo="/category/$slug"
        seeAllParams={{ slug: categorySlug }}
      />
      <div
        className={`grid gap-6 lg:grid-cols-2 ${reverse ? "lg:[&>*:first-child]:order-2" : ""}`}
      >
        <article className="rounded border border-rule bg-surface p-4">
          <Link to="/opportunity/$slug" params={{ slug: featured.slug }} className="group block">
            <div className="aspect-video overflow-hidden rounded border border-rule bg-navy-soft">
              <img
                src={listingImage(featured)}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>
            <time className="mt-3 block text-xs text-ink-muted" dateTime={featured.publishedAt}>
              {formatDate(featured.publishedAt)}
            </time>
            <h3 className="mt-1 text-xl font-semibold leading-snug text-navy group-hover:text-bridge">
              {formatListingTitle(featured)}
            </h3>
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">
              {featured.excerpt}
            </p>
            <span className="mt-3 inline-block text-sm font-semibold text-bridge">Read more</span>
            <p className="mt-2 text-xs text-ink-muted">{featured.readingMinutes} min read</p>
          </Link>
        </article>
        <div className="rounded border border-rule bg-surface px-4">
          {list.map((op) => (
            <Link
              key={op.slug}
              to="/opportunity/$slug"
              params={{ slug: op.slug }}
              className="group flex gap-3 border-b border-rule py-3 last:border-b-0"
            >
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded border border-rule bg-navy-soft">
                <img src={listingImage(op)} alt="" className="h-full w-full object-cover" loading="lazy" />
              </div>
              <div className="min-w-0">
                <h4 className="line-clamp-2 text-sm font-semibold text-navy group-hover:text-bridge">
                  {formatListingTitle(op)}
                </h4>
                <p className="mt-1 text-xs text-ink-muted">
                  {formatDate(op.publishedAt)}
                  {organizationLabel(op) ? ` · ${organizationLabel(op)}` : ""}
                </p>
              </div>
            </Link>
          ))}
          {list.length === 0 && (
            <p className="py-6 text-sm text-ink-muted">More listings coming soon.</p>
          )}
        </div>
      </div>
    </section>
  );
}
