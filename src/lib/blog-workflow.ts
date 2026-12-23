export const BLOG_STATUSES = [
  "draft",
  "in_review",
  "approved",
  "scheduled",
  "published",
  "archived",
] as const;

export type BlogStatus = (typeof BLOG_STATUSES)[number];

export function normalizeBlogStatus(value: string | null | undefined): BlogStatus {
  if (value && (BLOG_STATUSES as readonly string[]).includes(value)) {
    return value as BlogStatus;
  }
  return "draft";
}

export function isPublicBlogStatus(status: string | null | undefined, published: boolean): boolean {
  return published && normalizeBlogStatus(status) === "published";
}

export function bloggerCanEditStatus(status: BlogStatus): boolean {
  return status === "draft" || status === "in_review";
}

export function bloggerCanSubmit(status: BlogStatus): boolean {
  return status === "draft";
}

export function bloggerCanPublish(opts: {
  canPublishBlog: boolean;
  status: BlogStatus;
}): boolean {
  return opts.canPublishBlog && (opts.status === "draft" || opts.status === "approved");
}
