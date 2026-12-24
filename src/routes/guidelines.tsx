import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Newsletter } from "@/components/site/Newsletter";
import { EmptyState } from "@/components/site/EmptyState";
import { listBlogPosts } from "@/lib/content";
import type { BlogPost } from "@/data/opportunities";
import { formatDate } from "@/lib/format";
import { BRAND_JOURNAL, BRAND_NAME, pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";

export const Route = createFileRoute("/guidelines")({
  loader: async () => ({
    posts: await listBlogPosts({ kind: "guidelines" }),
  }),
  head: () => ({
    meta: [
      { title: pageTitle(BRAND_JOURNAL) },
      {
        name: "description",
        content: `Application guides, CV tips, statements of purpose, and study-abroad advice from ${BRAND_NAME} editors.`,
      },
      { property: "og:url", content: absoluteUrl("/guidelines") },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/guidelines") }],
  }),
  component: GuidelinesIndex,
});

function GuidelinesIndex() {
  const { posts } = Route.useLoaderData() as { posts: BlogPost[] };
  return (
    <SiteLayout>
      <section className="container-prose border-b border-rule pt-14 pb-10">
        <span className="eyebrow text-bridge">{BRAND_JOURNAL}</span>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-navy md:text-6xl">
          Application guidelines &amp; guides
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-muted">
          How-to articles for scholarship applications, CVs, statements of purpose, interviews, and studying abroad.
        </p>
      </section>
      <section className="container-prose pb-20 pt-10">
        {posts.length === 0 ? (
          <EmptyState
            title="No guidelines published yet"
            body="Original how-to articles will appear here after editorial review. Placeholder guides are not shown."
          />
        ) : (
          <div className="space-y-10">
            {posts.map((post) => (
              <article key={post.slug} className="border-b border-rule pb-10">
                <span className="eyebrow text-bridge">{post.category}</span>
                <h2 className="mt-2 font-display text-2xl font-bold text-navy">
                  <Link to="/blog/$slug" params={{ slug: post.slug }} className="hover:text-bridge">
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-3 text-ink-muted">{post.excerpt}</p>
                <p className="mt-3 text-sm text-ink-muted">
                  {formatDate(post.publishedAt)} · {post.readingMinutes} min read
                </p>
              </article>
            ))}
          </div>
        )}
        <div className="mt-16 max-w-md">
          <Newsletter variant="card" source="guidelines" />
        </div>
      </section>
    </SiteLayout>
  );
}
