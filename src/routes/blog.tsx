import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Newsletter } from "@/components/site/Newsletter";
import { listBlogCategories, listBlogPosts } from "@/lib/content";
import type { BlogPost } from "@/data/opportunities";
import { formatDate } from "@/lib/format";
import { BRAND_JOURNAL, BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/blog")({
  loader: async () => ({
    posts: await listBlogPosts(),
    categories: await listBlogCategories().catch(() => []),
  }),
  head: () => ({
    meta: [
      { title: pageTitle(BRAND_JOURNAL) },
      {
        name: "description",
        content: `Application guides, CV tips, statements of purpose, and study-abroad advice from ${BRAND_NAME} editors.`,
      },
      { property: "og:title", content: pageTitle(BRAND_JOURNAL) },
      {
        property: "og:description",
        content: "Guides for scholarship applications, interviews, and studying abroad.",
      },
      { property: "og:url", content: absoluteUrl("/blog") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/blog") }],
  }),
  component: BlogIndex,
});

function BlogIndex() {
  const { posts, categories } = Route.useLoaderData() as { posts: BlogPost[]; categories: string[] };
  return (
    <SiteLayout>
      <section className="container-prose border-b border-rule pt-14 pb-10">
        <span className="eyebrow text-bridge">{BRAND_JOURNAL}</span>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-6xl">
          Application guidelines &amp; guides
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-muted">
          Scholarship application guides, CV and resume preparation, statements of purpose,
          recommendation letters, study-abroad advice, and interview preparation — from published
          editorial articles only.
        </p>
      </section>

      <section className="container-prose pb-20 pt-10">
        {categories.length > 0 && (
          <div className="mb-8 flex flex-wrap gap-2">
            {categories.map((category) => (
              <a
                key={category}
                href={`/blog/category/${encodeURIComponent(category.toLowerCase().replace(/\s+/g, "-"))}`}
                className="border border-rule px-3 py-1 text-xs uppercase tracking-widest text-navy"
              >
                {category}
              </a>
            ))}
          </div>
        )}
        <div className="space-y-10">
          {posts.length === 0 && (
            <p className="text-ink-muted">No guidelines published yet. Check back soon.</p>
          )}
          {posts.map((post, idx) => (
            <article
              key={post.slug}
              className="grid gap-6 border-b border-rule pb-10 md:grid-cols-[240px_1fr]"
            >
              <Link
                to="/blog/$slug"
                params={{ slug: post.slug }}
                className="block aspect-[4/3] overflow-hidden border border-rule bg-navy-soft"
              >
                <img
                  src={post.image}
                  alt={post.title}
                  loading={idx === 0 ? "eager" : "lazy"}
                  className="h-full w-full object-cover"
                />
              </Link>
              <div>
                <span className="eyebrow text-bridge">{post.category}</span>
                <h2 className="mt-2 font-display text-2xl font-bold leading-tight text-navy md:text-3xl">
                  <Link
                    to="/blog/$slug"
                    params={{ slug: post.slug }}
                    className="hover:text-bridge"
                  >
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-3 text-ink-muted leading-relaxed">{post.excerpt}</p>
                <div className="meta-row mt-4">
                  <span>{formatDate(post.publishedAt)}</span>
                  <span>{post.readingMinutes} min read</span>
                  <span>{post.author}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="mt-16 max-w-md">
          <Newsletter variant="card" source="blog" />
        </div>
      </section>
    </SiteLayout>
  );
}
