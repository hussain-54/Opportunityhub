import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BlogPostTable, BlogStatusActions } from "@/components/blog/BlogPostTable";
import {
  listBlogCmsPosts,
  restoreBlogCmsPost,
  reviewBlogCmsPost,
  type BlogCmsRow,
} from "@/lib/blog-cms-fns";

export const Route = createFileRoute("/internal-admin/reviews")({
  component: EditorialReviews,
});

function EditorialReviews() {
  const [rows, setRows] = useState<BlogCmsRow[]>([]);
  const [filter, setFilter] = useState<"in_review" | "approved" | "archived">("in_review");

  async function load() {
    try {
      const data = await listBlogCmsPosts({ data: { status: filter } });
      setRows(data ?? []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load reviews.");
    }
  }

  useEffect(() => {
    void load();
  }, [filter]);

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-navy">Editorial reviews</h2>
      <p className="mt-2 text-sm text-ink-muted">
        Approve or reject submitted articles. Publication remains an admin action unless an explicit publish grant exists.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {(["in_review", "approved", "archived"] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`border px-3 py-1.5 text-xs uppercase tracking-widest ${
              filter === status ? "border-navy bg-navy text-white" : "border-rule text-navy"
            }`}
          >
            {status.replace("_", " ")}
          </button>
        ))}
      </div>
      <div className="mt-6">
        <BlogPostTable rows={rows} editTo={(id) => `/internal-admin/blog?edit=${id}`} />
        <div className="mt-4 space-y-3">
          {rows.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center gap-2 border border-rule p-3">
              <span className="text-sm font-semibold text-navy">{row.title}</span>
              <BlogStatusActions
                post={row}
                canReview
                onApprove={async () => {
                  await reviewBlogCmsPost({ data: { id: row.id, decision: "approve" } });
                  toast.success("Approved.");
                  void load();
                }}
                onReject={async () => {
                  await reviewBlogCmsPost({ data: { id: row.id, decision: "reject" } });
                  toast.success("Rejected.");
                  void load();
                }}
              />
              {row.status === "archived" ? (
                <button
                  type="button"
                  className="text-xs font-semibold text-bridge"
                  onClick={async () => {
                    await restoreBlogCmsPost({ data: { id: row.id } });
                    toast.success("Restored to draft.");
                    void load();
                  }}
                >
                  Restore
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
