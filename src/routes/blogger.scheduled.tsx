import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BlogPostTable } from "@/components/blog/BlogPostTable";
import { listBlogCmsPosts, type BlogCmsRow } from "@/lib/blog-cms-fns";

export const Route = createFileRoute("/blogger/scheduled")({
  component: BloggerScheduledPage,
});

function BloggerScheduledPage() {
  const [rows, setRows] = useState<BlogCmsRow[]>([]);
  useEffect(() => {
    void listBlogCmsPosts({ data: { mine: true, status: "scheduled" } }).then((data) => setRows(data ?? []));
  }, []);
  return (
    <div>
      <h2 className="mb-6 font-display text-2xl font-bold text-navy">Scheduled posts</h2>
      <BlogPostTable rows={rows} editTo={(id) => `/blogger/posts/${id}`} />
    </div>
  );
}
