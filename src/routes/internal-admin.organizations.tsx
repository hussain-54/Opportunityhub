import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminModal, AdminText, AdminArea, AdminToggle } from "@/components/admin/AdminFields";
import { slugify } from "@/lib/admin-utils";
import { writeAuditLog } from "@/lib/ops";
import { useAuth } from "@/lib/use-auth";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

export const Route = createFileRoute("/internal-admin/organizations")({
  component: AdminOrganizations,
});

type Row = {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  website_url: string | null;
  description: string | null;
  country: string | null;
  is_active: boolean;
};

function AdminOrganizations() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("organizations").select("*").order("name");
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this organization?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    const { error } = await supabase.from("organizations").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted.");
    load();
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy">Organizations</h2>
          <p className="mt-1 text-sm text-ink-muted">Providers and host institutions for opportunities.</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              name: "",
              slug: "",
              logo_url: "",
              website_url: "",
              description: "",
              country: "",
              is_active: true,
            })
          }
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
                <th className="p-3">Country</th>
                <th className="p-3">Active</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3">
                    <div className="font-semibold text-navy">{r.name}</div>
                    <div className="font-mono text-xs text-ink-muted">{r.slug}</div>
                  </td>
                  <td className="p-3 text-ink-muted">{r.country || "—"}</td>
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
        <OrgEditor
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

function OrgEditor({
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
    const payload = {
      name: v.name.trim(),
      slug: (v.slug || slugify(v.name)).trim(),
      logo_url: v.logo_url || null,
      website_url: v.website_url || null,
      description: v.description || null,
      country: v.country || null,
      is_active: !!v.is_active,
      updated_at: new Date().toISOString(),
    };
    const { error } = isNew
      ? await supabase.from("organizations").insert(payload)
      : await supabase.from("organizations").update(payload).eq("id", v.id!);
    setBusy(false);
    if (error) return toast.error(error.message);
    await writeAuditLog({
      actorId: user?.id,
      action: isNew ? "create" : "update",
      entity: "organizations",
      entityId: v.id,
      diff: payload,
    });
    toast.success("Saved.");
    onSaved();
  }

  return (
    <AdminModal title={isNew ? "New organization" : "Edit organization"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <AdminText
          label="Name"
          value={v.name ?? ""}
          onChange={(name) => setV({ ...v, name, slug: v.slug || slugify(name) })}
          required
        />
        <AdminText label="Slug" value={v.slug ?? ""} onChange={(slug) => setV({ ...v, slug })} />
        <AdminText label="Logo URL" value={v.logo_url ?? ""} onChange={(logo_url) => setV({ ...v, logo_url })} />
        <AdminText
          label="Website URL"
          value={v.website_url ?? ""}
          onChange={(website_url) => setV({ ...v, website_url })}
        />
        <AdminText label="Country" value={v.country ?? ""} onChange={(country) => setV({ ...v, country })} />
        <AdminArea
          label="Description"
          value={v.description ?? ""}
          onChange={(description) => setV({ ...v, description })}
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
