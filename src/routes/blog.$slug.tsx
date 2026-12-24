import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Newsletter } from "@/components/site/Newsletter";
import { AdSlot } from "@/components/site/AdSlot";
import { isGuidelinePost } from "@/lib/editorial";
import { BRAND_JOURNAL, BRAND_NEWS, pageTitle } from "@/lib/brand";
import { getBlogPostBySlug, listBlogPosts } from "@/lib/content";
import type { BlogPost } from "@/data/opportunities";
import { formatDate } from "@/lib/format";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }) => {
    const post = await getBlogPostBySlug(params.slug);
    if (!post) throw notFound();
    const related = (await listBlogPosts({ limit: 6 }))
      .filter((p) => p.slug !== post.slug)
      .slice(0, 3);
    return { post, related };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return { meta: [{ title: pageTitle("Article") }] };
    const { post } = loaderData;
    return {
      meta: [
        { title: pageTitle(post.seoTitle || post.title) },
        { name: "description", content: post.seoDescription || post.excerpt },
        { property: "og:title", content: post.seoTitle || post.title },
        { property: "og:description", content: post.seoDescription || post.excerpt },
        { property: "og:type", content: "article" },
        { property: "og:url", content: post.canonicalUrl || absoluteUrl(`/blog/${params.slug}`) },
        { property: "og:image", content: post.ogImage || post.image },
        { name: "twitter:image", content: post.image },
        { name: "twitter:title", content: post.title },
        { name: "twitter:description", content: post.excerpt },
      ],
      links: [{ rel: "canonical", href: post.canonicalUrl || absoluteUrl(`/blog/${params.slug}`) }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: post.title,
            datePublished: post.publishedAt,
            author: { "@type": "Person", name: post.author },
            image: post.image,
            description: post.excerpt,
          }),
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
                name: BRAND_JOURNAL,
                item: absoluteUrl("/blog"),
              },
              {
                "@type": "ListItem",
                position: 3,
                name: post.title,
                item: absoluteUrl(`/blog/${params.slug}`),
              },
            ],
          }),
        },
      ],
    };
  },
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-prose py-32 text-center">
        <h1 className="font-display text-4xl text-navy">Article not found</h1>
        <Link
          to="/blog"
          className="mt-6 inline-flex bg-navy px-5 py-3 text-xs font-bold uppercase tracking-widest text-white hover:bg-bridge"
        >
          Back to {BRAND_JOURNAL}
        </Link>
      </div>
    </SiteLayout>
  ),
  errorComponent: () => (
    <SiteLayout>
      <div className="container-prose py-32 text-center text-danger">Something went wrong.</div>
    </SiteLayout>
  ),
  component: BlogPostPage,
});

function BlogPostPage() {
  const { post, related } = Route.useLoaderData() as { post: BlogPost; related: BlogPost[] };
  const shareUrl = absoluteUrl(`/blog/${post.slug}`);
  const encoded = encodeURIComponent(shareUrl);
  const text = encodeURIComponent(post.title);

  return (
    <SiteLayout>
      <article className="container-prose max-w-3xl pt-12 pb-12">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          <Link to="/" className="hover:text-navy">
            Home
          </Link>
          <span>/</span>
          <Link to={isGuidelinePost(post.category) ? "/guidelines" : "/blog"} className="hover:text-navy">
            {isGuidelinePost(post.category) ? BRAND_JOURNAL : BRAND_NEWS}
          </Link>
        </nav>
        <span className="eyebrow text-bridge">{post.category}</span>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[1.1] text-navy text-balance md:text-5xl">
          {post.title}
        </h1>
        <p className="mt-5 text-xl leading-relaxed text-ink-muted">{post.excerpt}</p>
        <div className="meta-row mt-6">
          <span>{post.author}</span>
          <span>{formatDate(post.publishedAt)}</span>
          <span>{post.readingMinutes} min read</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <a
            href={`https://twitter.com/intent/tweet?url=${encoded}&text=${text}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-bridge hover:underline"
          >
            Share
          </a>
          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-bridge hover:underline"
          >
            LinkedIn
          </a>
          <a href={`mailto:?subject=${text}&body=${encoded}`} className="text-bridge hover:underline">
            Email
          </a>
        </div>
        <div className="my-10 aspect-[16/8] overflow-hidden border border-rule bg-navy-soft">
          <img src={post.image} alt={post.imageAlt || post.title} className="h-full w-full object-cover" />
        </div>
        {post.contentHtml ? (
          <div className="prose-article space-y-6" dangerouslySetInnerHTML={{ __html: post.contentHtml }} />
        ) : (
          <div className="prose-article space-y-6">
            {post.body.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )}
        <div className="mt-10">
          <AdSlot placement="in-article" />
        </div>
      </article>

      {related.length > 0 && (
        <section className="container-prose border-t border-rule py-14">
          <h2 className="section-title">Related guidelines</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                to="/blog/$slug"
                params={{ slug: r.slug }}
                className="border border-rule bg-surface p-4 hover:border-bridge"
              >
                <p className="eyebrow text-ink-muted">{r.category}</p>
                <h3 className="mt-2 font-display text-lg font-semibold text-navy">{r.title}</h3>
                <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{r.excerpt}</p>
                <p className="mt-3 text-xs text-ink-muted">
                  {formatDate(r.publishedAt)} · {r.readingMinutes} min
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Newsletter />
    </SiteLayout>
  );
}
