import { Link } from "@tanstack/react-router";
import type { BlogCmsRow } from "@/lib/blog-cms-fns";

export function BlogPostTable({
  rows,
  editTo,
}: {
  rows: BlogCmsRow[];
  editTo: (id: string) => string;
}) {
  return (
    <div className="overflow-x-auto border border-rule bg-white">
      <table className="w-full text-sm">
        <thead className="bg-paper">
          <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
            <th className="p-3">Title</th>
            <th className="p-3">Status</th>
            <th className="p-3">Author</th>
            <th className="p-3"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-rule">
              <td className="p-3 font-semibold text-navy">{row.title}</td>
              <td className="p-3 font-mono text-[10px] uppercase">{row.status.replace("_", " ")}</td>
              <td className="p-3 text-ink-muted">{row.author}</td>
              <td className="p-3 text-right">
                <a href={editTo(row.id)} className="text-bridge hover:underline">
                  Edit
                </a>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="p-8 text-center text-ink-muted">
                No posts yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function BlogStatusActions({
  post,
  canReview,
  canPublish,
  onSubmit,
  onApprove,
  onReject,
  onPublish,
  onUnpublish,
  onArchive,
}: {
  post: BlogCmsRow;
  canReview?: boolean;
  canPublish?: boolean;
  onSubmit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onPublish?: () => void;
  onUnpublish?: () => void;
  onArchive?: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {post.status === "draft" && onSubmit && (
        <button type="button" onClick={onSubmit} className="border border-rule px-3 py-2 text-xs uppercase">
          Submit for review
        </button>
      )}
      {canReview && post.status === "in_review" && onApprove && (
        <button type="button" onClick={onApprove} className="border border-rule px-3 py-2 text-xs uppercase">
          Approve
        </button>
      )}
      {canReview && post.status === "in_review" && onReject && (
        <button type="button" onClick={onReject} className="border border-rule px-3 py-2 text-xs uppercase">
          Reject
        </button>
      )}
      {canPublish && onPublish && post.status !== "published" && (
        <button type="button" onClick={onPublish} className="bg-navy px-3 py-2 text-xs uppercase text-white">
          Publish
        </button>
      )}
      {canReview && post.status === "published" && onUnpublish && (
        <button type="button" onClick={onUnpublish} className="border border-rule px-3 py-2 text-xs uppercase">
          Unpublish
        </button>
      )}
      {canReview && onArchive && post.status !== "archived" && (
        <button type="button" onClick={onArchive} className="border border-rule px-3 py-2 text-xs uppercase">
          Archive
        </button>
      )}
      {post.slug && post.status === "published" && (
        <Link to="/blog/$slug" params={{ slug: post.slug }} className="px-3 py-2 text-xs uppercase text-bridge">
          View public
        </Link>
      )}
    </div>
  );
}
