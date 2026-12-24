import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { requireOpportunityStaff } from "@/lib/authorize";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus } from "lucide-react";
import { getSql } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { AdminModal, AdminText } from "@/components/admin/AdminFields";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

export const Route = createFileRoute("/internal-admin/degree-levels")({
  component: AdminDegreeLevels,
});

type Row = { id: string; name: string; slug: string; sort_order: number };

const listDegreeLevelsAdmin = createServerFn({ method: "GET" }).handler(async () => {
  await requireOpportunityStaff();
  const sql = getSql();
  const rows = await sql`
    select id, name, slug, sort_order
    from degree_levels
    order by sort_order asc
  `;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    sort_order: Number(r.sort_order),
  })) as Row[];
});

const deleteDegreeLevel = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    const sql = getSql();
    await sql`delete from degree_levels where id = ${data.id}`;
    return { ok: true as const };
  });

const upsertDegreeLevel = createServerFn({ method: "POST" })
  .validator((data: { id?: string; name: string; slug: string; sort_order: number }) => data)
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    const sql = getSql();
    if (data.id) {
      await sql`
        update degree_levels
        set name = ${data.name}, slug = ${data.slug}, sort_order = ${data.sort_order}
        where id = ${data.id}
      `;
    } else {
      await sql`
        insert into degree_levels (name, slug, sort_order)
        values (${data.name}, ${data.slug}, ${data.sort_order})
      `;
    }
    return { ok: true as const };
  });

function AdminDegreeLevels() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setRows(await listDegreeLevelsAdmin());
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load degree levels.");
      setRows([]);
    }
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this degree level?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    try {
      await deleteDegreeLevel({ data: { id } });
      toast.success("Deleted.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-navy">Degree levels</h2>
        <button
          type="button"
          onClick={() => setEditing({ name: "", slug: "", sort_order: 0 })}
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
                <th className="p-3">Name</th>
                <th className="p-3">Slug</th>
                <th className="p-3">Order</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-semibold text-navy">{r.name}</td>
                  <td className="p-3 font-mono text-xs text-ink-muted">{r.slug}</td>
                  <td className="p-3 font-mono text-xs">{r.sort_order}</td>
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
        <LevelEditor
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

function LevelEditor({
  value,
  onClose,
  onSaved,
}: {
  value: Partial<Row>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const isNew = !v.id;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!v.name) return toast.error("Name required.");
    setBusy(true);
    try {
      await upsertDegreeLevel({
        data: {
          id: v.id,
          name: v.name,
          slug: v.slug || slugify(v.name),
          sort_order: Number(v.sort_order) || 0,
        },
      });
      toast.success("Saved.");
      onSaved();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminModal title={isNew ? "New degree level" : "Edit degree level"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <AdminText
          label="Name"
          value={v.name ?? ""}
          onChange={(t) => setV({ ...v, name: t, slug: v.slug || slugify(t) })}
          required
        />
        <AdminText label="Slug" value={v.slug ?? ""} onChange={(t) => setV({ ...v, slug: slugify(t) })} required />
        <AdminText
          label="Sort order"
          type="number"
          value={String(v.sort_order ?? 0)}
          onChange={(t) => setV({ ...v, sort_order: Number(t) })}
        />
        <div className="flex justify-end gap-3 border-t border-rule pt-4">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-ink-muted">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-navy px-5 py-3 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-bridge disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </AdminModal>
  );
}
