import { createFileRoute } from "@tanstack/react-router";
import { BlogCmsEditor } from "@/components/blog/BlogCmsEditor";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/blogger/posts/new")({
  component: BloggerNewPostPage,
});

function BloggerNewPostPage() {
  const { session } = useAuth();
  return (
    <div>
      <h2 className="mb-6 font-display text-2xl font-bold text-navy">Create post</h2>
      <BlogCmsEditor
        lockAuthor
        authorName={session?.user.email ?? "Blogger"}
        uploadEndpoint="/api/blogger/upload-image"
        onSaved={(id) => {
          window.location.assign(`/blogger/posts/${id}`);
        }}
      />
    </div>
  );
}
