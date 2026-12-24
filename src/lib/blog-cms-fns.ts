import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { requireAdminMfa, requirePermission } from "@/lib/authorize";
import { isAdminRole, isBloggerRole } from "@/lib/roles";
import { writeAuditLog } from "@/lib/ops";
import { slugify } from "@/lib/slug";
import { sanitizeHtml } from "@/lib/sanitize-html";
import {
  bloggerCanEditStatus,
  bloggerCanPublish,
  bloggerCanSubmit,
  normalizeBlogStatus,
  type BlogStatus,
} from "@/lib/blog-workflow";

export type BlogCmsRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  author_id: string | null;
  image: string;
  image_alt: string | null;
  body: string[];
  content_html: string;
  tags: string[];
  reading_minutes: number;
  published: boolean;
  published_at: string | null;
  status: BlogStatus;
  scheduled_for: string | null;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  og_image: string | null;
  review_notes: string | null;
  updated_at: string;
};

export type BlogCmsPayload = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  image: string;
  image_alt: string | null;
  body: string[];
  content_html: string;
  tags: string[];
  reading_minutes: number;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  og_image: string | null;
  scheduled_for: string | null;
};

const BLOG_SELECT = `
  id, slug, title, excerpt, category, author, author_id, image, image_alt, body,
  content_html, tags, reading_minutes, published, published_at, status,
  scheduled_for, seo_title, seo_description, canonical_url, og_image,
  review_notes, updated_at
`;

function asRow(row: Record<string, unknown>): BlogCmsRow {
  return {
    id: String(row.id),
    slug: String(row.slug ?? ""),
    title: String(row.title ?? ""),
    excerpt: String(row.excerpt ?? ""),
    category: String(row.category ?? "Editorial"),
    author: String(row.author ?? "FutureBridge Editors"),
    author_id: row.author_id == null ? null : String(row.author_id),
    image: String(row.image ?? ""),
    image_alt: row.image_alt == null ? null : String(row.image_alt),
    body: Array.isArray(row.body) ? row.body.map(String) : [],
    content_html: String(row.content_html ?? ""),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    reading_minutes: Number(row.reading_minutes ?? 5),
    published: Boolean(row.published),
    published_at: row.published_at == null ? null : String(row.published_at),
    status: normalizeBlogStatus(String(row.status ?? "draft")),
    scheduled_for: row.scheduled_for == null ? null : String(row.scheduled_for),
    seo_title: row.seo_title == null ? null : String(row.seo_title),
    seo_description: row.seo_description == null ? null : String(row.seo_description),
    canonical_url: row.canonical_url == null ? null : String(row.canonical_url),
    og_image: row.og_image == null ? null : String(row.og_image),
    review_notes: row.review_notes == null ? null : String(row.review_notes),
    updated_at: String(row.updated_at ?? ""),
  };
}

function htmlToBody(html: string): string[] {
  return html
    .replace(/<\/p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/h[1-4]>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function normalizePayload(payload: BlogCmsPayload): BlogCmsPayload {
  const title = payload.title.trim();
  if (!title) throw new Error("Title required.");
  const html = sanitizeHtml(payload.content_html || "");
  const body = payload.body?.length ? payload.body : htmlToBody(html);
  return {
    slug: slugify(payload.slug || title),
    title,
    excerpt: (payload.excerpt || "").trim(),
    category: (payload.category || "Editorial").trim() || "Editorial",
    author: (payload.author || "").trim() || "FutureBridge Editors",
    image: (payload.image || "").trim(),
    image_alt: payload.image_alt?.trim() || null,
    body,
    content_html: html,
    tags: (payload.tags ?? []).map((tag) => tag.trim()).filter(Boolean).slice(0, 20),
    reading_minutes: Math.max(1, Number(payload.reading_minutes) || 5),
    seo_title: payload.seo_title?.trim() || null,
    seo_description: payload.seo_description?.trim() || null,
    canonical_url: payload.canonical_url?.trim() || null,
    og_image: payload.og_image?.trim() || null,
    scheduled_for: payload.scheduled_for?.trim() || null,
  };
}

async function loadPost(id: string): Promise<BlogCmsRow> {
  const sql = getSql();
  const rows = (await sql.query(`select ${BLOG_SELECT} from blog_posts where id = $1::uuid limit 1`, [
    id,
  ])) as Record<string, unknown>[];
  const row = rows[0];
  if (!row) throw new Error("Post not found.");
  return asRow(row);
}

function assertCanMutateOwn(
  session: { userId: string; role: string },
  post: BlogCmsRow,
): void {
  if (isAdminRole(session.role) || session.role === "editor") return;
  if (!isBloggerRole(session.role)) throw new Error("Forbidden");
  if (post.author_id !== session.userId) throw new Error("Forbidden");
  if (!bloggerCanEditStatus(post.status) && post.status !== "approved") {
    throw new Error("This post can no longer be edited by the author.");
  }
}

export const listBlogCmsPosts = createServerFn({ method: "GET" })
  .validator((data?: { mine?: boolean; status?: string | null }) => data ?? {})
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.access");
    const sql = getSql();
    const mineOnly = Boolean(data?.mine) || isBloggerRole(session.role);
    const status = data?.status ? normalizeBlogStatus(data.status) : null;
    const rows = (await sql`
      select
        id, slug, title, excerpt, category, author, author_id, image, image_alt, body,
        content_html, tags, reading_minutes, published, published_at, status,
        scheduled_for, seo_title, seo_description, canonical_url, og_image,
        review_notes, updated_at
      from blog_posts
      where (${mineOnly} = false or author_id = ${session.userId})
        and (${status}::text is null or status::text = ${status})
      order by updated_at desc
    `) as Record<string, unknown>[];
    return rows.map(asRow);
  });

export const getBlogCmsPost = createServerFn({ method: "GET" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.access");
    const post = await loadPost(data.id);
    if (isBloggerRole(session.role) && post.author_id !== session.userId) {
      throw new Error("Forbidden");
    }
    return post;
  });

export const saveBlogCmsPost = createServerFn({ method: "POST" })
  .validator((data: { id?: string; payload: BlogCmsPayload }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.edit");
    const sql = getSql();
    const payload = normalizePayload(data.payload);
    const authorName = session.name || payload.author;

    if (data.id) {
      const existing = await loadPost(data.id);
      assertCanMutateOwn(session, existing);
      const nextStatus =
        isBloggerRole(session.role) && existing.status === "in_review" ? "draft" : existing.status;
      await sql`
        update blog_posts set
          slug = ${payload.slug},
          title = ${payload.title},
          excerpt = ${payload.excerpt},
          category = ${payload.category},
          author = ${isBloggerRole(session.role) ? authorName : payload.author},
          image = ${payload.image},
          image_alt = ${payload.image_alt},
          body = ${payload.body},
          content_html = ${payload.content_html},
          tags = ${payload.tags},
          reading_minutes = ${payload.reading_minutes},
          seo_title = ${payload.seo_title},
          seo_description = ${payload.seo_description},
          canonical_url = ${payload.canonical_url},
          og_image = ${payload.og_image},
          scheduled_for = ${payload.scheduled_for}::timestamptz,
          status = ${nextStatus}::content_status,
          published = ${existing.status === "published"},
          updated_at = now()
        where id = ${data.id}::uuid
      `;
      await writeAuditLog({
        actorId: session.userId,
        action: "blog.update",
        entity: "blog_posts",
        entityId: data.id,
        diff: { slug: payload.slug, status: nextStatus },
      });
      return { id: data.id };
    }

    const rows = await sql`
      insert into blog_posts (
        slug, title, excerpt, category, author, author_id, image, image_alt, body,
        content_html, tags, reading_minutes, published, status, seo_title,
        seo_description, canonical_url, og_image, scheduled_for
      ) values (
        ${payload.slug}, ${payload.title}, ${payload.excerpt}, ${payload.category},
        ${isBloggerRole(session.role) ? authorName : payload.author},
        ${session.userId}, ${payload.image}, ${payload.image_alt}, ${payload.body},
        ${payload.content_html}, ${payload.tags}, ${payload.reading_minutes},
        false, 'draft', ${payload.seo_title}, ${payload.seo_description},
        ${payload.canonical_url}, ${payload.og_image}, ${payload.scheduled_for}::timestamptz
      )
      returning id
    `;
    const id = String(rows[0].id);
    await writeAuditLog({
      actorId: session.userId,
      action: "blog.create",
      entity: "blog_posts",
      entityId: id,
      diff: { slug: payload.slug, status: "draft" },
    });
    return { id };
  });

export const submitBlogCmsPost = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.submit");
    const post = await loadPost(data.id);
    assertCanMutateOwn(session, post);
    if (!bloggerCanSubmit(post.status)) throw new Error("Only drafts can be submitted.");
    const sql = getSql();
    await sql`
      update blog_posts
      set status = 'in_review', published = false, updated_at = now()
      where id = ${data.id}::uuid
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "blog.submit",
      entity: "blog_posts",
      entityId: data.id,
    });
    return { ok: true as const };
  });

export const reviewBlogCmsPost = createServerFn({ method: "POST" })
  .validator((data: { id: string; decision: "approve" | "reject"; notes?: string }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.review");
    const post = await loadPost(data.id);
    if (post.status !== "in_review" && post.status !== "approved") {
      throw new Error("Only submitted posts can be reviewed.");
    }
    const sql = getSql();
    const next = data.decision === "approve" ? "approved" : "draft";
    await sql`
      update blog_posts
      set status = ${next}::content_status,
          published = false,
          review_notes = ${data.notes?.trim() || null},
          updated_at = now()
      where id = ${data.id}::uuid
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: data.decision === "approve" ? "blog.approve" : "blog.reject",
      entity: "blog_posts",
      entityId: data.id,
      diff: { notes: data.notes ?? null },
    });
    return { ok: true as const };
  });

export const publishBlogCmsPost = createServerFn({ method: "POST" })
  .validator((data: { id: string; scheduledFor?: string | null }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.publish");
    const post = await loadPost(data.id);
    if (isBloggerRole(session.role)) {
      if (post.author_id !== session.userId) throw new Error("Forbidden");
      if (!bloggerCanPublish({ canPublishBlog: session.canPublishBlog, status: post.status })) {
        throw new Error("Publishing permission is required.");
      }
    }
    const sql = getSql();
    const scheduledFor = data.scheduledFor?.trim() || post.scheduled_for;
    if (scheduledFor && new Date(scheduledFor).getTime() > Date.now()) {
      await sql`
        update blog_posts
        set status = 'scheduled',
            published = false,
            scheduled_for = ${scheduledFor}::timestamptz,
            updated_at = now()
        where id = ${data.id}::uuid
      `;
    } else {
      await sql`
        update blog_posts
        set status = 'published',
            published = true,
            published_at = coalesce(published_at, now()),
            scheduled_for = null,
            updated_at = now()
        where id = ${data.id}::uuid
      `;
    }
    await writeAuditLog({
      actorId: session.userId,
      action: "blog.publish",
      entity: "blog_posts",
      entityId: data.id,
    });
    return { ok: true as const };
  });

export const unpublishBlogCmsPost = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.review");
    await loadPost(data.id);
    const sql = getSql();
    await sql`
      update blog_posts
      set status = 'approved', published = false, updated_at = now()
      where id = ${data.id}::uuid
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "blog.unpublish",
      entity: "blog_posts",
      entityId: data.id,
    });
    return { ok: true as const };
  });

export const archiveBlogCmsPost = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.review");
    await loadPost(data.id);
    const sql = getSql();
    await sql`
      update blog_posts
      set status = 'archived', published = false, updated_at = now()
      where id = ${data.id}::uuid
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "blog.archive",
      entity: "blog_posts",
      entityId: data.id,
    });
    return { ok: true as const };
  });

export const restoreBlogCmsPost = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("blog.review");
    await loadPost(data.id);
    const sql = getSql();
    await sql`
      update blog_posts
      set status = 'draft', published = false, updated_at = now()
      where id = ${data.id}::uuid
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "blog.restore",
      entity: "blog_posts",
      entityId: data.id,
    });
    return { ok: true as const };
  });

export const deleteBlogCmsPost = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requireAdminMfa();
    const sql = getSql();
    await sql`delete from blog_posts where id = ${data.id}::uuid`;
    await writeAuditLog({
      actorId: session.userId,
      action: "blog.delete",
      entity: "blog_posts",
      entityId: data.id,
    });
    return { ok: true as const };
  });
