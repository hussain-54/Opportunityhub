import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";

export const getPublicAuthor = createServerFn({ method: "GET" })
  .validator((data: { slug: string }) => data)
  .handler(async ({ data }) => {
    const sql = getSql();
    try {
      const rows = await sql`
        select id, full_name, bio, avatar_url, public_slug, social_twitter, social_linkedin, social_website
        from profiles
        where public_slug = ${data.slug}
        limit 1
      `;
      const profile = rows[0] as Record<string, unknown> | undefined;
      if (!profile) return null;
      const posts = await sql`
        select slug, title, excerpt, published_at
        from blog_posts
        where author_id = ${String(profile.id)}
          and published = true
          and status = 'published'
        order by published_at desc
      `;
      if ((posts as unknown[]).length === 0) return null;
      return {
        name: String(profile.full_name || "FutureBridge author"),
        bio: profile.bio == null ? null : String(profile.bio),
        avatarUrl: profile.avatar_url == null ? null : String(profile.avatar_url),
        socialTwitter: profile.social_twitter == null ? null : String(profile.social_twitter),
        socialLinkedin: profile.social_linkedin == null ? null : String(profile.social_linkedin),
        socialWebsite: profile.social_website == null ? null : String(profile.social_website),
        posts: (posts as Record<string, unknown>[]).map((post) => ({
          slug: String(post.slug),
          title: String(post.title),
          excerpt: String(post.excerpt ?? ""),
          publishedAt: String(post.published_at ?? ""),
        })),
      };
    } catch {
      return null;
    }
  });
