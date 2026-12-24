import { createServerFn } from "@tanstack/react-start";
import { requireStaff } from "@/lib/authorize";
import { getSql } from "@/lib/db";
import { slugify } from "@/lib/slug";

export const loadOwnAuthorProfile = createServerFn({ method: "GET" }).handler(async () => {
  const session = await requireStaff();
  const sql = getSql();
  const rows = await sql`
    select full_name, bio, public_slug, social_twitter, social_linkedin, social_website
    from profiles
    where id = ${session.userId}
    limit 1
  `;
  const row = rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    full_name: row.full_name == null ? null : String(row.full_name),
    bio: row.bio == null ? null : String(row.bio),
    public_slug: row.public_slug == null ? null : String(row.public_slug),
    social_twitter: row.social_twitter == null ? null : String(row.social_twitter),
    social_linkedin: row.social_linkedin == null ? null : String(row.social_linkedin),
    social_website: row.social_website == null ? null : String(row.social_website),
  };
});

export const saveOwnAuthorProfile = createServerFn({ method: "POST" })
  .validator(
    (data: {
      fullName: string;
      bio: string;
      publicSlug: string;
      socialTwitter: string;
      socialLinkedin: string;
      socialWebsite: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    const session = await requireStaff();
    const sql = getSql();
    const slug = slugify(data.publicSlug || data.fullName);
    await sql`
      update profiles set
        full_name = ${data.fullName.trim() || null},
        bio = ${data.bio.trim() || null},
        public_slug = ${slug || null},
        social_twitter = ${data.socialTwitter.trim() || null},
        social_linkedin = ${data.socialLinkedin.trim() || null},
        social_website = ${data.socialWebsite.trim() || null},
        updated_at = now()
      where id = ${session.userId}
    `;
    return { ok: true as const, slug };
  });
