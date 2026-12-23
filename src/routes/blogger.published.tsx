import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BlogPostTable } from "@/components/blog/BlogPostTable";
import { listBlogCmsPosts, type BlogCmsRow } from "@/lib/blog-cms-fns";

export const Route = createFileRoute("/blogger/published")({
  component: BloggerPublishedPage,
});

function BloggerPublishedPage() {
  const [rows, setRows] = useState<BlogCmsRow[]>([]);
  useEffect(() => {
    void listBlogCmsPosts({ data: { mine: true, status: "published" } }).then((data) => setRows(data ?? []));
  }, []);
  return (
    <div>
      <h2 className="mb-6 font-display text-2xl font-bold text-navy">Published posts</h2>
      <BlogPostTable rows={rows} editTo={(id) => `/blogger/posts/${id}`} />
    </div>
  );
}
