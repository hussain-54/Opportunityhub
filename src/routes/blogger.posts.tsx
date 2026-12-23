import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BlogPostTable } from "@/components/blog/BlogPostTable";
import { listBlogCmsPosts, type BlogCmsRow } from "@/lib/blog-cms-fns";

export const Route = createFileRoute("/blogger/posts")({
  component: BloggerPostsPage,
});

function BloggerPostsPage() {
  const [rows, setRows] = useState<BlogCmsRow[]>([]);
  useEffect(() => {
    void listBlogCmsPosts({ data: { mine: true } }).then((data) => setRows(data ?? []));
  }, []);
  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-navy">My posts</h2>
        <a href="/blogger/posts/new" className="bg-navy px-4 py-2 text-xs uppercase text-white">
          Create post
        </a>
      </div>
      <BlogPostTable rows={rows} editTo={(id) => `/blogger/posts/${id}`} />
    </div>
  );
}
