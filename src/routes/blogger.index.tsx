import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { listBlogCmsPosts, type BlogCmsRow } from "@/lib/blog-cms-fns";

export const Route = createFileRoute("/blogger/")({
  component: BloggerOverview,
});

function BloggerOverview() {
  const [rows, setRows] = useState<BlogCmsRow[]>([]);

  useEffect(() => {
    void listBlogCmsPosts({ data: { mine: true } }).then((data) => setRows(data ?? []));
  }, []);

  const drafts = rows.filter((r) => r.status === "draft").length;
  const review = rows.filter((r) => r.status === "in_review").length;
  const published = rows.filter((r) => r.status === "published").length;
  const scheduled = rows.filter((r) => r.status === "scheduled").length;

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-navy">Overview</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-4">
        <Stat label="Drafts" value={drafts} />
        <Stat label="In review" value={review} />
        <Stat label="Published" value={published} />
        <Stat label="Scheduled" value={scheduled} />
      </div>
      <p className="mt-6 text-sm text-ink-muted">
        Create drafts, submit them for Super Admin review, and publish only if publishing permission is granted.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-rule bg-white p-4">
      <p className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">{label}</p>
      <p className="mt-2 font-display text-3xl text-navy">{value}</p>
    </div>
  );
}
