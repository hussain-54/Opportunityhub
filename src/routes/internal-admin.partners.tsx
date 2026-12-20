import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { requireAdminMfa } from "@/lib/authorize";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus } from "lucide-react";
import { getSql } from "@/lib/db";
import { AdminModal, AdminText, AdminToggle } from "@/components/admin/AdminFields";
import { writeAuditLog, type Json } from "@/lib/ops";
import { useAuth } from "@/lib/use-auth";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

export const Route = createFileRoute("/internal-admin/partners")({
  component: AdminPartners,
});

type Row = {
  id: string;
  name: string;
  logo_url: string | null;
  website_url: string | null;
  sort_order: number;
  is_active: boolean;
};

const listPartners = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdminMfa();
  const sql = getSql();
  const rows = await sql`
    select id, name, logo_url, website_url, sort_order, is_active
    from partners
    order by sort_order asc
  `;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    logo_url: r.logo_url == null ? null : String(r.logo_url),
    website_url: r.website_url == null ? null : String(r.website_url),
    sort_order: Number(r.sort_order),
    is_active: Boolean(r.is_active),
  })) as Row[];
});

const deletePartner = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireAdminMfa();
    const sql = getSql();
    await sql`delete from partners where id = ${data.id}`;
    return { ok: true as const };
  });

const upsertPartner = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id?: string;
      name: string;
      logo_url: string | null;
      website_url: string | null;
      sort_order: number;
      is_active: boolean;
      actorId?: string | null;
    }) => data,
  )
  .handler(async ({ data }) => {
    await requireAdminMfa();
    const sql = getSql();
    if (data.id) {
      await sql`
        update partners
        set
          name = ${data.name},
          logo_url = ${data.logo_url},
          website_url = ${data.website_url},
          sort_order = ${data.sort_order},
          is_active = ${data.is_active}
        where id = ${data.id}
      `;
    } else {
      await sql`
        insert into partners (name, logo_url, website_url, sort_order, is_active)
        values (
          ${data.name},
          ${data.logo_url},
          ${data.website_url},
          ${data.sort_order},
          ${data.is_active}
        )
      `;
    }
    const diff: Json = {
      name: data.name,
      logo_url: data.logo_url,
      website_url: data.website_url,
      sort_order: data.sort_order,
      is_active: data.is_active,
    };
    await writeAuditLog({
      actorId: data.actorId,
      action: data.id ? "update" : "create",
      entity: "partners",
      entityId: data.id,
      diff,
    });
    return { ok: true as const };
  });

function AdminPartners() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      setRows(await listPartners());
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load partners.");
      setRows([]);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this partner?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    try {
      await deletePartner({ data: { id } });
      toast.success("Deleted.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-navy">Partners</h2>
        <button
          type="button"
          onClick={() => setEditing({ name: "", logo_url: "", website_url: "", sort_order: 0, is_active: true })}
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
                <th className="p-3">Website</th>
                <th className="p-3">Active</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-semibold text-navy">{r.name}</td>
                  <td className="p-3 text-xs text-ink-muted">{r.website_url || "—"}</td>
                  <td className="p-3">{r.is_active ? "Yes" : "No"}</td>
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
        <PartnerEditor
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

function PartnerEditor({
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
    if (!v.name?.trim()) return toast.error("Name required");
    setBusy(true);
    try {
      await upsertPartner({
        data: {
          id: v.id,
          name: v.name.trim(),
          logo_url: v.logo_url || null,
          website_url: v.website_url || null,
          sort_order: Number(v.sort_order) || 0,
          is_active: !!v.is_active,
          actorId: user?.id,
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
    <AdminModal title={isNew ? "New partner" : "Edit partner"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <AdminText label="Name" value={v.name ?? ""} onChange={(name) => setV({ ...v, name })} required />
        <AdminText label="Logo URL" value={v.logo_url ?? ""} onChange={(logo_url) => setV({ ...v, logo_url })} />
        <AdminText
          label="Website URL"
          value={v.website_url ?? ""}
          onChange={(website_url) => setV({ ...v, website_url })}
        />
        <AdminText
          label="Sort order"
          value={String(v.sort_order ?? 0)}
          onChange={(s) => setV({ ...v, sort_order: Number(s) || 0 })}
        />
        <AdminToggle label="Active" checked={!!v.is_active} onChange={(is_active) => setV({ ...v, is_active })} />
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
