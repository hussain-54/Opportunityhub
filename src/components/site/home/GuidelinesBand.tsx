import { Link } from "@tanstack/react-router";
import type { BlogPost } from "@/data/opportunities";
import { SectionHeader } from "@/components/site/home/SectionHeader";
import { formatDate } from "@/lib/format";
import { PLACEHOLDER_IMAGE } from "@/lib/listing-display";
import { EmptyState } from "@/components/site/EmptyState";
import { BRAND_JOURNAL } from "@/lib/brand";

type Props = {
  posts: BlogPost[];
};

export function GuidelinesBand({ posts }: Props) {
  if (posts.length === 0) {
    return (
      <section className="container-prose section-pad border-t border-rule">
        <SectionHeader title={BRAND_JOURNAL} seeAllHref="/guidelines" seeAllLabel="See all guides" />
        <EmptyState
          title="No guidelines published yet"
          body="Original how-to articles will appear here after editorial review."
        />
      </section>
    );
  }
  const [featured, ...rest] = posts;
  const list = rest.slice(0, 5);
  const featuredImage = featured.image?.trim() ? featured.image : PLACEHOLDER_IMAGE;

  return (
    <section className="container-prose section-pad border-t border-rule">
      <SectionHeader title={BRAND_JOURNAL} seeAllHref="/guidelines" seeAllLabel="See all guides" />
      <div className="grid gap-6 lg:grid-cols-2">
        <article className="rounded border border-rule bg-surface p-4">
          <Link to="/blog/$slug" params={{ slug: featured.slug }} className="group block">
            <div className="aspect-video overflow-hidden rounded border border-rule bg-navy-soft">
              <img src={featuredImage} alt="" className="h-full w-full object-cover" loading="lazy" />
            </div>
            <time className="mt-3 block text-xs text-ink-muted" dateTime={featured.publishedAt}>
              {formatDate(featured.publishedAt)}
            </time>
            <h3 className="mt-1 text-xl font-semibold leading-snug text-navy group-hover:text-bridge">
              {featured.title}
            </h3>
            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-muted">{featured.excerpt}</p>
            <span className="mt-3 inline-block text-sm font-semibold text-bridge">Read more</span>
            <p className="mt-2 text-xs text-ink-muted">{featured.readingMinutes} min read</p>
          </Link>
        </article>
        <div className="rounded border border-rule bg-surface px-4">
          {list.map((post) => (
            <Link
              key={post.slug}
              to="/blog/$slug"
              params={{ slug: post.slug }}
              className="group flex gap-3 border-b border-rule py-3 last:border-b-0"
            >
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded border border-rule bg-navy-soft">
                <img
                  src={post.image?.trim() ? post.image : PLACEHOLDER_IMAGE}
                  alt=""
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="min-w-0">
                <h4 className="line-clamp-2 text-sm font-semibold text-navy group-hover:text-bridge">
                  {post.title}
                </h4>
                <p className="mt-1 text-xs text-ink-muted">{formatDate(post.publishedAt)}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
