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

export const Route = createFileRoute("/internal-admin/fields-of-study")({
  component: AdminFieldsOfStudy,
});

type Row = { id: string; name: string; slug: string };

const listFieldsOfStudyAdmin = createServerFn({ method: "GET" }).handler(async () => {
  await requireOpportunityStaff();
  const sql = getSql();
  const rows = await sql`
    select id, name, slug
    from fields_of_study
    order by name asc
  `;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
  })) as Row[];
});

const deleteFieldOfStudy = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    const sql = getSql();
    await sql`delete from fields_of_study where id = ${data.id}`;
    return { ok: true as const };
  });

const upsertFieldOfStudy = createServerFn({ method: "POST" })
  .validator((data: { id?: string; name: string; slug: string }) => data)
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    const sql = getSql();
    if (data.id) {
      await sql`
        update fields_of_study
        set name = ${data.name}, slug = ${data.slug}
        where id = ${data.id}
      `;
    } else {
      await sql`
        insert into fields_of_study (name, slug)
        values (${data.name}, ${data.slug})
      `;
    }
    return { ok: true as const };
  });

function AdminFieldsOfStudy() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setRows(await listFieldsOfStudyAdmin());
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load fields of study.");
      setRows([]);
    }
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this field of study?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    try {
      await deleteFieldOfStudy({ data: { id } });
      toast.success("Deleted.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-navy">Fields of study</h2>
        <button
          type="button"
          onClick={() => setEditing({ name: "", slug: "" })}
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
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-semibold text-navy">{r.name}</td>
                  <td className="p-3 font-mono text-xs text-ink-muted">{r.slug}</td>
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
        <FieldEditor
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

function FieldEditor({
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
      await upsertFieldOfStudy({
        data: {
          id: v.id,
          name: v.name,
          slug: v.slug || slugify(v.name),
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
    <AdminModal title={isNew ? "New field of study" : "Edit field of study"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <AdminText
          label="Name"
          value={v.name ?? ""}
          onChange={(t) => setV({ ...v, name: t, slug: v.slug || slugify(t) })}
          required
        />
        <AdminText label="Slug" value={v.slug ?? ""} onChange={(t) => setV({ ...v, slug: slugify(t) })} required />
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
