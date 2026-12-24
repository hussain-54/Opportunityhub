import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { EmptyState } from "@/components/site/EmptyState";
import { getPublicAuthor } from "@/lib/public-authors";
import { pageTitle } from "@/lib/brand";
import { absoluteUrl } from "@/lib/site-url";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/author/$slug")({
  loader: async ({ params }) => {
    const author = await getPublicAuthor({ data: { slug: params.slug } });
    if (!author) throw notFound();
    return { author };
  },
  head: ({ loaderData, params }) => ({
    meta: [
      { title: pageTitle(loaderData?.author.name || "Author") },
      { property: "og:url", content: absoluteUrl(`/author/${params.slug}`) },
    ],
    links: [{ rel: "canonical", href: absoluteUrl(`/author/${params.slug}`) }],
  }),
  component: AuthorPage,
  notFoundComponent: () => (
    <SiteLayout>
      <div className="container-prose py-24 text-center">
        <h1 className="font-display text-4xl text-navy">Author not found</h1>
      </div>
    </SiteLayout>
  ),
});

function AuthorPage() {
  const { author } = Route.useLoaderData();
  return (
    <SiteLayout>
      <section className="container-prose max-w-3xl py-16">
        <p className="eyebrow text-bridge">Author</p>
        <h1 className="mt-3 font-display text-4xl font-bold text-navy">{author.name}</h1>
        {author.bio ? <p className="mt-4 text-lg text-ink-muted">{author.bio}</p> : null}
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          {author.socialTwitter ? (
            <a href={author.socialTwitter} className="text-bridge hover:underline" rel="noopener noreferrer" target="_blank">
              Twitter
            </a>
          ) : null}
          {author.socialLinkedin ? (
            <a href={author.socialLinkedin} className="text-bridge hover:underline" rel="noopener noreferrer" target="_blank">
              LinkedIn
            </a>
          ) : null}
          {author.socialWebsite ? (
            <a href={author.socialWebsite} className="text-bridge hover:underline" rel="noopener noreferrer" target="_blank">
              Website
            </a>
          ) : null}
        </div>
        <div className="mt-12 space-y-6">
          {author.posts.length === 0 ? (
            <EmptyState title="No published articles yet" body="Published work from this author will appear here." />
          ) : (
            author.posts.map((post) => (
              <article key={post.slug} className="border-b border-rule pb-6">
                <h2 className="font-display text-2xl text-navy">
                  <Link to="/blog/$slug" params={{ slug: post.slug }} className="hover:text-bridge">
                    {post.title}
                  </Link>
                </h2>
                <p className="mt-2 text-sm text-ink-muted">{formatDate(post.publishedAt)}</p>
                <p className="mt-2 text-ink-muted">{post.excerpt}</p>
              </article>
            ))
          )}
        </div>
      </section>
    </SiteLayout>
  );
}
