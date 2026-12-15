import { getSql } from "@/lib/db";

export type CmsPage = {
  slug: string;
  title: string;
  contentHtml: string;
};

export async function getPublishedPage(slug: string): Promise<CmsPage | null> {
  try {
    const sql = getSql();
    const rows = await sql`
      select slug, title, content_html, status
      from pages
      where slug = ${slug}
        and status = 'published'
      limit 1
    `;
    const data = rows[0] as
      | { slug: string; title: string; content_html: string; status: string }
      | undefined;

    if (!data) return null;
    if (!data.content_html?.trim()) return null;

    return {
      slug: data.slug,
      title: data.title,
      contentHtml: data.content_html,
    };
  } catch {
    return null;
  }
}
