import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus, X } from "lucide-react";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { slugify, parseLines } from "@/lib/admin-utils";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";
import { useAdminSaveHotkey } from "@/hooks/use-admin-save-hotkey";
import { useUnsavedWarning } from "@/hooks/use-unsaved-warning";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";
import { isAdminRole } from "@/lib/roles";

export const Route = createFileRoute("/internal-admin/blog")({
  component: AdminBlog,
});

interface Row {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  category: string | null;
  author: string | null;
  image: string | null;
  body: string[] | null;
  reading_minutes: number | null;
  published: boolean;
  published_at: string | null;
}

type BlogPayload = {
  slug: string;
  title: string;
  excerpt: string | null;
  category: string;
  author: string;
  image: string | null;
  body: string[];
  reading_minutes: number;
  published: boolean;
  published_at: string;
};

async function assertAdmin() {
  const session = await getSessionFromRequest();
  if (!session || !isAdminRole(session.role)) throw new Error("Unauthorized");
  return session;
}

const listBlogPosts = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const rows = await sql`
    select id, slug, title, excerpt, category, author, image, body,
           reading_minutes, published, published_at
    from blog_posts
    order by published_at desc nulls last
  `;
  return rows as Row[];
});

const deleteBlogPost = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await assertAdmin();
    const sql = getSql();
    await sql`delete from blog_posts where id = ${data.id}::uuid`;
    return { ok: true as const };
  });

const saveBlogPost = createServerFn({ method: "POST" })
  .validator((data: { id?: string; payload: BlogPayload }) => data)
  .handler(async ({ data }) => {
    await assertAdmin();
    const sql = getSql();
    const p = data.payload;
    if (data.id) {
      await sql`
        update blog_posts set
          slug = ${p.slug},
          title = ${p.title},
          excerpt = ${p.excerpt},
          category = ${p.category},
          author = ${p.author},
          image = ${p.image},
          body = ${p.body},
          reading_minutes = ${p.reading_minutes},
          published = ${p.published},
          published_at = ${p.published_at}::timestamptz,
          updated_at = now()
        where id = ${data.id}::uuid
      `;
      return { id: data.id };
    }
    const rows = await sql`
      insert into blog_posts (
        slug, title, excerpt, category, author, image, body,
        reading_minutes, published, published_at
      ) values (
        ${p.slug}, ${p.title}, ${p.excerpt}, ${p.category}, ${p.author}, ${p.image},
        ${p.body}, ${p.reading_minutes}, ${p.published}, ${p.published_at}::timestamptz
      )
      returning id
    `;
    return { id: String(rows[0].id) };
  });

const empty = (): Partial<Row> => ({
  slug: "", title: "", excerpt: "", category: "Editorial",
  author: "FutureBridge Editors", image: "", body: [],
  reading_minutes: 5, published: true,
});

function AdminBlog() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await listBlogPosts();
      setRows(data ?? []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load posts.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this post?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    try {
      await deleteBlogPost({ data: { id } });
      toast.success("Deleted.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-serif text-2xl font-bold text-navy">Articles / Guidelines</h2>
        <button onClick={() => setEditing(empty())} className="inline-flex items-center gap-2 bg-navy px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-orange">
          <Plus className="h-3 w-3" /> New
        </button>
      </div>

      {loading ? <AdminListSkeleton /> : (
        <div className="border border-rule bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">Title</th>
                <th className="p-3">Category</th>
                <th className="p-3">Author</th>
                <th className="p-3">Status</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-serif font-bold text-navy">{r.title}</td>
                  <td className="p-3 text-ink-muted">{r.category}</td>
                  <td className="p-3 text-ink-muted">{r.author}</td>
                  <td className="p-3 font-mono text-[10px] uppercase">{r.published ? <span className="text-navy">Published</span> : <span className="text-ink-muted">Draft</span>}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <button onClick={() => setEditing(r)} className="p-2 text-navy hover:text-bridge"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => onDelete(r.id)} className="p-2 text-danger hover:opacity-70"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-ink-muted">No posts yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {editing && <BlogEditor value={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

function BlogEditor({ value, onClose, onSaved }: { value: Partial<Row>; onClose: () => void; onSaved: () => void }) {
  const confirmDanger = useConfirmDanger();
  const [v, setV] = useState<Partial<Row>>(value);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const isNew = !v.id;
  const vRef = useRef(v);
  vRef.current = v;
  useUnsavedWarning(dirty);

  function patch(next: Partial<Row>) {
    setDirty(true);
    setV((prev) => ({ ...prev, ...next }));
  }

  async function persist(opts?: { close?: boolean }) {
    const current = vRef.current;
    if (!current.title) {
      toast.error("Title required.");
      return false;
    }
    setBusy(true);
    const payload: BlogPayload = {
      slug: current.slug || slugify(current.title!),
      title: current.title!,
      excerpt: current.excerpt || null,
      category: current.category || "Editorial",
      author: current.author || "FutureBridge Editors",
      image: current.image || null,
      body: current.body ?? [],
      reading_minutes: Number(current.reading_minutes) || 5,
      published: current.published ?? true,
      published_at: current.published_at ?? new Date().toISOString(),
    };
    try {
      await saveBlogPost({ data: { id: isNew ? undefined : current.id, payload } });
      toast.success("Saved.");
      setDirty(false);
      if (opts?.close !== false) onSaved();
      return true;
    } catch (err: any) {
      toast.error(err?.message ?? "Save failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await persist({ close: true });
  }

  const persistRef = useRef(persist);
  persistRef.current = persist;
  const onHotSave = useCallback(() => {
    void persistRef.current({ close: false });
  }, []);
  useAdminSaveHotkey(onHotSave);

  async function requestClose() {
    if (dirty) {
      const ok = await confirmDanger({
        title: "Discard unsaved changes?",
        description: "Your edits will be lost if you close now.",
        confirmLabel: "Discard",
      });
      if (!ok) return;
    }
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 overflow-y-auto" onClick={requestClose}>
      <div className="min-h-full p-4 md:p-10">
        <div className="mx-auto max-w-3xl bg-white border border-rule" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between p-5 border-b border-rule sticky top-0 bg-white z-10">
            <h3 className="font-serif text-2xl font-bold text-navy">{isNew ? "New post" : "Edit post"}</h3>
            <button type="button" onClick={requestClose} className="p-2 hover:text-bridge"><X className="h-5 w-5" /></button>
          </div>
          <form onSubmit={onSubmit} className="p-6 space-y-5">
            <p className="text-xs text-ink-muted">
              {dirty ? "Unsaved changes" : "All changes saved"} · Ctrl+S to save
            </p>
            <Field label="Title" value={v.title ?? ""} onChange={(t) => patch({ title: t, slug: v.slug || slugify(t) })} required />
            <Field label="Slug" value={v.slug ?? ""} onChange={(t) => patch({ slug: slugify(t) })} required />
            <Area label="Excerpt" value={v.excerpt ?? ""} onChange={(t) => patch({ excerpt: t })} rows={2} />
            <div className="grid md:grid-cols-2 gap-5">
              <Field label="Category" value={v.category ?? ""} onChange={(t) => patch({ category: t })} placeholder="Guides, Essays, Field Notes…" />
              <Field label="Author" value={v.author ?? ""} onChange={(t) => patch({ author: t })} />
            </div>
            <div>
              <label className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70 mb-2 block">Cover image</label>
              <ImageUploader value={v.image ?? ""} onChange={(url) => patch({ image: url })} />
            </div>
            <div>
              <label className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70 mb-2 block">Body (one paragraph per line)</label>
              <textarea rows={12} value={(v.body ?? []).join("\n")} onChange={(e) => patch({ body: parseLines(e.target.value) })}
                className="w-full border border-rule px-3 py-2 outline-none text-sm focus:border-navy" />
            </div>
            <div className="grid md:grid-cols-2 gap-5">
              <Field label="Reading minutes" type="number" value={String(v.reading_minutes ?? 5)} onChange={(t) => patch({ reading_minutes: Number(t) })} />
              <label className="flex items-end gap-2 cursor-pointer pb-2">
                <input type="checkbox" checked={v.published ?? true} onChange={(e) => patch({ published: e.target.checked })} className="h-4 w-4 accent-navy" />
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-navy">Published</span>
              </label>
            </div>
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-rule">
              <button type="button" onClick={requestClose} className="px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted hover:text-navy">Cancel</button>
              <button type="submit" disabled={busy} className="bg-navy px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-orange disabled:opacity-60">
                {busy ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", placeholder, required }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; required?: boolean }) {
  return (
    <div>
      <label className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70 mb-2 block">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} required={required}
        className="w-full border border-rule px-3 py-2 outline-none text-sm focus:border-navy" />
    </div>
  );
}

function Area({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <div>
      <label className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted/70 mb-2 block">{label}</label>
      <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full border border-rule px-3 py-2 outline-none text-sm focus:border-navy" />
    </div>
  );
}
