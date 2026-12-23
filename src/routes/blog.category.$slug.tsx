import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { listBlogPosts } from "@/lib/content";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/blog/category/$slug")({
  loader: async ({ params }) => {
    const category = decodeURIComponent(params.slug).replace(/-/g, " ");
    const posts = await listBlogPosts({ category });
    return { category, posts };
  },
  head: ({ loaderData, params }) => ({
    meta: [
      { title: pageTitle(loaderData?.category || "Blog category") },
      { property: "og:url", content: absoluteUrl(`/blog/category/${params.slug}`) },
    ],
    links: [{ rel: "canonical", href: absoluteUrl(`/blog/category/${params.slug}`) }],
  }),
  component: BlogCategoryPage,
});

function BlogCategoryPage() {
  const { category, posts } = Route.useLoaderData() as {
    category: string;
    posts: Awaited<ReturnType<typeof listBlogPosts>>;
  };
  return (
    <SiteLayout>
      <section className="container-prose py-14">
        <Link to="/blog" className="text-sm text-bridge">
          All articles
        </Link>
        <h1 className="mt-3 font-display text-4xl font-bold text-navy">{category}</h1>
        <div className="mt-8 space-y-6">
          {posts.map((post) => (
            <article key={post.slug} className="border-b border-rule pb-6">
              <Link to="/blog/$slug" params={{ slug: post.slug }} className="font-display text-2xl text-navy">
                {post.title}
              </Link>
              <p className="mt-2 text-sm text-ink-muted">
                {post.author} · {formatDate(post.publishedAt)}
              </p>
            </article>
          ))}
          {posts.length === 0 && <p className="text-ink-muted">No published articles in this category.</p>}
        </div>
      </section>
    </SiteLayout>
  );
}
