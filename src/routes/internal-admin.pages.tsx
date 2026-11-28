import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminModal, AdminText, AdminSelect } from "@/components/admin/AdminFields";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { slugify } from "@/lib/admin-utils";
import { writeAuditLog } from "@/lib/ops";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/internal-admin/pages")({
  component: AdminPages,
});

type Status = "draft" | "in_review" | "scheduled" | "published" | "archived";

type Row = {
  id: string;
  slug: string;
  title: string;
  content_html: string;
  status: Status;
  updated_at: string;
};

function AdminPages() {
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("pages").select("*").order("slug");
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy">Pages</h2>
          <p className="mt-1 text-sm text-ink-muted">
            CMS overrides for privacy, terms, disclaimer, cookies. Leave draft to keep hardcoded fallbacks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ slug: "", title: "", content_html: "<p></p>", status: "draft" })}
          className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-bridge"
        >
          <Plus className="h-3 w-3" /> New
        </button>
      </div>
      {loading ? (
        <p className="text-ink-muted">Loading…</p>
      ) : (
        <div className="overflow-x-auto border border-rule bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">Title</th>
                <th className="p-3">Slug</th>
                <th className="p-3">Status</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-semibold text-navy">{r.title}</td>
                  <td className="p-3 font-mono text-xs">/{r.slug}</td>
                  <td className="p-3 font-mono text-xs">{r.status}</td>
                  <td className="p-3 text-right">
                    <button type="button" onClick={() => setEditing(r)} className="p-2 text-navy hover:text-bridge">
                      <Pencil className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <PageEditor
          value={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function PageEditor({
  value,
  onClose,
  onSaved,
}: {
  value: Partial<Row>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const isNew = !v.id;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!v.title?.trim() || !(v.slug || slugify(v.title || "")).trim()) {
      toast.error("Title and slug required");
      return;
    }
    setBusy(true);
    const payload = {
      title: v.title.trim(),
      slug: (v.slug || slugify(v.title)).trim(),
      content_html: v.content_html || "",
      status: (v.status as Status) || "draft",
      updated_at: new Date().toISOString(),
    };
    const { error } = isNew
      ? await supabase.from("pages").insert(payload)
      : await supabase.from("pages").update(payload).eq("id", v.id!);
    setBusy(false);
    if (error) return toast.error(error.message);
    await writeAuditLog({
      actorId: user?.id,
      action: isNew ? "create" : "update",
      entity: "pages",
      entityId: v.id,
      diff: payload,
    });
    toast.success("Saved.");
    onSaved();
  }

  return (
    <AdminModal title={isNew ? "New page" : "Edit page"} onClose={onClose} wide>
      <form onSubmit={onSubmit} className="space-y-4">
        <AdminText
          label="Title"
          value={v.title ?? ""}
          onChange={(title) => setV({ ...v, title, slug: v.slug || slugify(title) })}
          required
        />
        <AdminText label="Slug" value={v.slug ?? ""} onChange={(slug) => setV({ ...v, slug })} required />
        <AdminSelect
          label="Status"
          value={(v.status as string) ?? "draft"}
          onChange={(status) => setV({ ...v, status: status as Status })}
        >
          <option value="draft">Draft (use hardcoded fallback)</option>
          <option value="published">Published (override public page)</option>
          <option value="archived">Archived</option>
        </AdminSelect>
        <div>
          <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">Content</p>
          <RichTextEditor value={v.content_html ?? ""} onChange={(content_html) => setV({ ...v, content_html })} />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-bridge disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
    </AdminModal>
  );
}
