import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BlogCmsEditor } from "@/components/blog/BlogCmsEditor";
import { BlogPostTable, BlogStatusActions } from "@/components/blog/BlogPostTable";
import {
  archiveBlogCmsPost,
  deleteBlogCmsPost,
  getBlogCmsPost,
  listBlogCmsPosts,
  publishBlogCmsPost,
  reviewBlogCmsPost,
  unpublishBlogCmsPost,
  type BlogCmsRow,
} from "@/lib/blog-cms-fns";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

export const Route = createFileRoute("/internal-admin/blog")({
  component: AdminBlog,
});

function AdminBlog() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<BlogCmsRow[]>([]);
  const [editing, setEditing] = useState<BlogCmsRow | "new" | null>(null);
  const [filter, setFilter] = useState<string>("");

  async function load() {
    try {
      const data = await listBlogCmsPosts({ data: { status: filter || null } });
      setRows(data ?? []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load posts.");
    }
  }

  useEffect(() => {
    void load();
  }, [filter]);

  async function openEdit(id: string) {
    try {
      setEditing(await getBlogCmsPost({ data: { id } }));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not open post.");
    }
  }

  if (editing) {
    const post = editing === "new" ? null : editing;
    return (
      <div className="space-y-6">
        <button type="button" onClick={() => setEditing(null)} className="text-sm text-bridge">
          Back to articles
        </button>
        <h2 className="font-display text-2xl font-bold text-navy">{post ? "Edit article" : "New article"}</h2>
        {post && (
          <BlogStatusActions
            post={post}
            canReview
            canPublish
            onApprove={async () => {
              await reviewBlogCmsPost({ data: { id: post.id, decision: "approve" } });
              toast.success("Approved.");
              await openEdit(post.id);
            }}
            onReject={async () => {
              await reviewBlogCmsPost({ data: { id: post.id, decision: "reject" } });
              toast.success("Rejected.");
              await openEdit(post.id);
            }}
            onPublish={async () => {
              await publishBlogCmsPost({ data: { id: post.id, scheduledFor: post.scheduled_for } });
              toast.success("Published.");
              await openEdit(post.id);
            }}
            onUnpublish={async () => {
              await unpublishBlogCmsPost({ data: { id: post.id } });
              toast.success("Unpublished.");
              await openEdit(post.id);
            }}
            onArchive={async () => {
              await archiveBlogCmsPost({ data: { id: post.id } });
              toast.success("Archived.");
              await openEdit(post.id);
            }}
          />
        )}
        <BlogCmsEditor
          value={post}
          onSaved={async (id) => {
            await openEdit(id);
            await load();
          }}
        />
        {post && (
          <button
            type="button"
            className="text-sm text-danger"
            onClick={async () => {
              const ok = await confirmDanger({
                title: "Delete this post?",
                description: "This cannot be undone.",
              });
              if (!ok) return;
              await deleteBlogCmsPost({ data: { id: post.id } });
              setEditing(null);
              await load();
            }}
          >
            Delete post
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold text-navy">Articles / Guidelines</h2>
        <div className="flex gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="border border-rule px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="in_review">In review</option>
            <option value="approved">Approved</option>
            <option value="scheduled">Scheduled</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          <button type="button" onClick={() => setEditing("new")} className="bg-navy px-4 py-2 text-xs uppercase text-white">
            New
          </button>
        </div>
      </div>
      <div onClick={(e) => {
        const target = e.target as HTMLElement;
        const anchor = target.closest("a");
        if (!anchor) return;
        const href = anchor.getAttribute("href") || "";
        const match = href.match(/\/internal-admin\/blog\/(.+)$/) || href.match(/\/admin\/blog\/(.+)$/);
        if (match) {
          e.preventDefault();
          void openEdit(match[1]);
        }
      }}>
        <BlogPostTable rows={rows} editTo={(id) => `/internal-admin/blog?edit=${id}`} />
      </div>
    </div>
  );
}
