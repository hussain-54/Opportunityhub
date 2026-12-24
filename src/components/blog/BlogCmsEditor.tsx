import { useEffect, useState, type FormEvent } from "react";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { toast } from "sonner";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { RichTextEditor, htmlToParagraphs } from "@/components/admin/RichTextEditor";
import { slugify } from "@/lib/slug";
import type { BlogCmsPayload, BlogCmsRow } from "@/lib/blog-cms-fns";
import { saveBlogCmsPost } from "@/lib/blog-cms-fns";

type Props = {
  value?: Partial<BlogCmsRow> | null;
  uploadEndpoint?: string;
  lockAuthor?: boolean;
  authorName?: string;
  onSaved: (id: string) => void;
};

function emptyPayload(authorName?: string): BlogCmsPayload {
  return {
    slug: "",
    title: "",
    excerpt: "",
    category: "Editorial",
    author: authorName || "FutureBridge Editors",
    image: "",
    image_alt: "",
    body: [],
    content_html: "",
    tags: [],
    reading_minutes: 5,
    seo_title: "",
    seo_description: "",
    canonical_url: "",
    og_image: "",
    scheduled_for: "",
  };
}

export function BlogCmsEditor({
  value,
  uploadEndpoint,
  lockAuthor,
  authorName,
  onSaved,
}: Props) {
  const [payload, setPayload] = useState<BlogCmsPayload>(() => ({
    ...emptyPayload(authorName),
    slug: value?.slug ?? "",
    title: value?.title ?? "",
    excerpt: value?.excerpt ?? "",
    category: value?.category ?? "Editorial",
    author: value?.author ?? authorName ?? "FutureBridge Editors",
    image: value?.image ?? "",
    image_alt: value?.image_alt ?? "",
    body: value?.body ?? [],
    content_html:
      value?.content_html ||
      (value?.body ?? []).map((p) => `<p>${p}</p>`).join(""),
    tags: value?.tags ?? [],
    reading_minutes: value?.reading_minutes ?? 5,
    seo_title: value?.seo_title ?? "",
    seo_description: value?.seo_description ?? "",
    canonical_url: value?.canonical_url ?? "",
    og_image: value?.og_image ?? "",
    scheduled_for: value?.scheduled_for ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!payload.title.trim()) return;
    const handle = window.setTimeout(() => {
      void saveBlogCmsPost({
        data: {
          id: value?.id,
          payload: {
            ...payload,
            slug: payload.slug || slugify(payload.title),
            body: payload.body.length ? payload.body : htmlToParagraphs(payload.content_html),
            author: lockAuthor ? authorName || payload.author : payload.author,
          },
        },
      })
        .then((result) => {
          setSavedAt(new Date().toLocaleTimeString());
          if (!value?.id) onSaved(result.id);
        })
        .catch(() => {
          /* autosave is best-effort */
        });
    }, 4000);
    return () => window.clearTimeout(handle);
  }, [payload, value?.id, lockAuthor, authorName, onSaved]);

  function patch(next: Partial<BlogCmsPayload>) {
    setPayload((prev) => ({ ...prev, ...next }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!payload.title.trim()) {
      toast.error("Title required.");
      return;
    }
    setBusy(true);
    try {
      const result = await saveBlogCmsPost({
        data: {
          id: value?.id,
          payload: {
            ...payload,
            slug: payload.slug || slugify(payload.title),
            body: payload.body.length ? payload.body : htmlToParagraphs(payload.content_html),
            author: lockAuthor ? authorName || payload.author : payload.author,
          },
        },
      });
      toast.success("Saved.");
      onSaved(result.id);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field
        label="Title"
        value={payload.title}
        onChange={(title) => patch({ title, slug: payload.slug || slugify(title) })}
      />
      <Field label="Slug" value={payload.slug} onChange={(slug) => patch({ slug: slugify(slug) })} />
      <Area label="Excerpt" value={payload.excerpt} onChange={(excerpt) => patch({ excerpt })} />
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Category" value={payload.category} onChange={(category) => patch({ category })} />
        <Field
          label="Author"
          value={payload.author}
          onChange={(author) => patch({ author })}
          disabled={lockAuthor}
        />
      </div>
      <Field
        label="Tags (comma separated)"
        value={payload.tags.join(", ")}
        onChange={(raw) =>
          patch({
            tags: raw
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean),
          })
        }
      />
      <div>
        <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
          Cover image
        </label>
        <ImageUploader
          value={payload.image}
          onChange={(image) => patch({ image })}
          uploadEndpoint={uploadEndpoint}
        />
      </div>
      <Field
        label="Cover image alt / caption"
        value={payload.image_alt ?? ""}
        onChange={(image_alt) => patch({ image_alt })}
      />
      <div>
        <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
          Body
        </label>
        <RichTextEditor
          value={payload.content_html}
          onChange={(content_html) => patch({ content_html, body: htmlToParagraphs(content_html) })}
        />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label="SEO title"
          value={payload.seo_title ?? ""}
          onChange={(seo_title) => patch({ seo_title })}
        />
        <Field
          label="Canonical URL"
          value={payload.canonical_url ?? ""}
          onChange={(canonical_url) => patch({ canonical_url })}
        />
      </div>
      <Area
        label="Meta description"
        value={payload.seo_description ?? ""}
        onChange={(seo_description) => patch({ seo_description })}
      />
      <Field
        label="Open Graph image"
        value={payload.og_image ?? ""}
        onChange={(og_image) => patch({ og_image })}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label="Reading minutes"
          type="number"
          value={String(payload.reading_minutes)}
          onChange={(raw) => patch({ reading_minutes: Number(raw) || 5 })}
        />
        <Field
          label="Schedule for"
          type="datetime-local"
          value={payload.scheduled_for ? payload.scheduled_for.slice(0, 16) : ""}
          onChange={(scheduled_for) => patch({ scheduled_for })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="bg-navy px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-orange disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save draft"}
        </button>
        <button
          type="button"
          onClick={() => setPreview((v) => !v)}
          className="border border-rule px-4 py-3 text-xs font-semibold uppercase tracking-widest text-navy"
        >
          {preview ? "Hide preview" : "Preview"}
        </button>
        {savedAt ? <span className="text-xs text-ink-muted">Autosaved {savedAt}</span> : null}
      </div>
      {preview ? (
        <div
          className="prose max-w-none border border-rule bg-paper p-4"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(payload.content_html) }}
        />
      ) : null}
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
        {label}
      </label>
      <input
        type={type}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-rule px-3 py-2 text-sm outline-none focus:border-navy disabled:bg-paper"
      />
    </div>
  );
}

function Area({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70">
        {label}
      </label>
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-rule px-3 py-2 text-sm outline-none focus:border-navy"
      />
    </div>
  );
}
