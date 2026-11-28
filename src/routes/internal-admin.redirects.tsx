import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminModal, AdminText, AdminSelect } from "@/components/admin/AdminFields";
import { normalizeRedirectPath, writeAuditLog } from "@/lib/ops";
import { useAuth } from "@/lib/use-auth";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

export const Route = createFileRoute("/internal-admin/redirects")({
  component: AdminRedirects,
});

type Row = {
  id: string;
  from_path: string;
  to_path: string;
  status_code: number;
};

function AdminRedirects() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("redirects").select("*").order("from_path");
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this redirect?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    const { error } = await supabase.from("redirects").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted.");
    load();
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy">Redirects</h2>
          <p className="mt-1 text-sm text-ink-muted">301/302 path redirects for SEO moves.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ from_path: "", to_path: "", status_code: 301 })}
          className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-bridge"
        >
          <Plus className="h-3 w-3" /> New
        </button>
      </div>
      {loading ? (
        <AdminListSkeleton />
      ) : (
        <div className="overflow-x-auto border border-rule bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">From</th>
                <th className="p-3">To</th>
                <th className="p-3">Code</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-mono text-xs">{r.from_path}</td>
                  <td className="p-3 font-mono text-xs">{r.to_path}</td>
                  <td className="p-3 font-mono text-xs">{r.status_code}</td>
                  <td className="p-3 text-right">
                    <button type="button" onClick={() => setEditing(r)} className="p-2 text-navy hover:text-bridge">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => onDelete(r.id)} className="p-2 text-danger">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <RedirectEditor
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

function RedirectEditor({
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
    const from_path = normalizeRedirectPath(v.from_path || "");
    const to_path = (v.to_path || "").trim();
    if (!from_path || !to_path) return toast.error("From and to paths required");
    setBusy(true);
    const payload = {
      from_path,
      to_path,
      status_code: Number(v.status_code) || 301,
    };
    const { error } = isNew
      ? await supabase.from("redirects").insert(payload)
      : await supabase.from("redirects").update(payload).eq("id", v.id!);
    setBusy(false);
    if (error) return toast.error(error.message);
    await writeAuditLog({
      actorId: user?.id,
      action: isNew ? "create" : "update",
      entity: "redirects",
      entityId: v.id,
      diff: payload,
    });
    toast.success("Saved.");
    onSaved();
  }

  return (
    <AdminModal title={isNew ? "New redirect" : "Edit redirect"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <AdminText
          label="From path"
          value={v.from_path ?? ""}
          onChange={(from_path) => setV({ ...v, from_path })}
          placeholder="/old-path"
          required
        />
        <AdminText
          label="To path or URL"
          value={v.to_path ?? ""}
          onChange={(to_path) => setV({ ...v, to_path })}
          placeholder="/new-path"
          required
        />
        <AdminSelect
          label="Status code"
          value={String(v.status_code ?? 301)}
          onChange={(s) => setV({ ...v, status_code: Number(s) })}
        >
          <option value="301">301 Permanent</option>
          <option value="302">302 Temporary</option>
          <option value="307">307</option>
          <option value="308">308</option>
        </AdminSelect>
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
