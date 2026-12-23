import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BlogCmsEditor } from "@/components/blog/BlogCmsEditor";
import { BlogStatusActions } from "@/components/blog/BlogPostTable";
import {
  getBlogCmsPost,
  publishBlogCmsPost,
  submitBlogCmsPost,
  type BlogCmsRow,
} from "@/lib/blog-cms-fns";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/blogger/posts/$id")({
  component: BloggerEditPostPage,
});

function BloggerEditPostPage() {
  const { id } = Route.useParams();
  const { canPublishBlog } = useAuth();
  const [post, setPost] = useState<BlogCmsRow | null>(null);

  async function load() {
    try {
      setPost(await getBlogCmsPost({ data: { id } }));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not load post.");
    }
  }

  useEffect(() => {
    void load();
  }, [id]);

  if (!post) return <p className="text-ink-muted">Loading…</p>;

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy">Edit post</h2>
      <p className="font-mono text-xs uppercase text-ink-muted">Status: {post.status.replace("_", " ")}</p>
      {post.review_notes && <p className="text-sm text-ink-muted">Review notes: {post.review_notes}</p>}
      <BlogStatusActions
        post={post}
        canPublish={canPublishBlog && post.status !== "published"}
        onSubmit={async () => {
          try {
            await submitBlogCmsPost({ data: { id: post.id } });
            toast.success("Submitted for review.");
            await load();
          } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Submit failed.");
          }
        }}
        onPublish={async () => {
          try {
            await publishBlogCmsPost({ data: { id: post.id, scheduledFor: post.scheduled_for } });
            toast.success("Publish request completed.");
            await load();
          } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Publish failed.");
          }
        }}
      />
      <BlogCmsEditor
        value={post}
        lockAuthor
        authorName={post.author}
        uploadEndpoint="/api/blogger/upload-image"
        onSaved={() => void load()}
      />
    </div>
  );
}
