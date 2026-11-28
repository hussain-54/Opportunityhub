import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminModal, AdminText, AdminArea, AdminToggle } from "@/components/admin/AdminFields";
import { writeAuditLog } from "@/lib/ops";
import { useAuth } from "@/lib/use-auth";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

export const Route = createFileRoute("/internal-admin/ads")({
  component: AdminAds,
});

type Row = {
  id: string;
  placement: string;
  title: string | null;
  image_url: string | null;
  target_url: string | null;
  html: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  impressions: number;
  clicks: number;
  sort_order: number;
};

const PLACEMENTS = ["leaderboard", "rectangle", "skyscraper", "in-article", "home_top", "sidebar", "footer"];

function AdminAds() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("ad_slots").select("*").order("sort_order");
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this ad slot?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    const { error } = await supabase.from("ad_slots").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted.");
    load();
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-navy">Ad slots</h2>
        <button
          type="button"
          onClick={() =>
            setEditing({
              placement: "leaderboard",
              title: "",
              image_url: "",
              target_url: "",
              html: "",
              is_active: true,
              sort_order: 0,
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
                <th className="p-3">Placement</th>
                <th className="p-3">Title</th>
                <th className="p-3">Active</th>
                <th className="p-3">Impr / Clicks</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-mono text-xs">{r.placement}</td>
                  <td className="p-3 font-semibold text-navy">{r.title || "—"}</td>
                  <td className="p-3">{r.is_active ? "Yes" : "No"}</td>
                  <td className="p-3 font-mono text-xs">
                    {r.impressions} / {r.clicks}
                  </td>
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
        <AdEditor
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

function AdEditor({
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
    if (!v.placement) return toast.error("Placement required");
    setBusy(true);
    const payload = {
      placement: v.placement,
      title: v.title || null,
      image_url: v.image_url || null,
      target_url: v.target_url || null,
      html: v.html || null,
      starts_at: v.starts_at || null,
      ends_at: v.ends_at || null,
      is_active: !!v.is_active,
      sort_order: Number(v.sort_order) || 0,
      updated_at: new Date().toISOString(),
    };
    const { error } = isNew
      ? await supabase.from("ad_slots").insert(payload)
      : await supabase.from("ad_slots").update(payload).eq("id", v.id!);
    setBusy(false);
    if (error) return toast.error(error.message);
    await writeAuditLog({
      actorId: user?.id,
      action: isNew ? "create" : "update",
      entity: "ad_slots",
      entityId: v.id,
      diff: payload,
    });
    toast.success("Saved.");
    onSaved();
  }

  return (
    <AdminModal title={isNew ? "New ad slot" : "Edit ad slot"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block text-sm">
          <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
            Placement
          </span>
          <select
            value={v.placement ?? "leaderboard"}
            onChange={(e) => setV({ ...v, placement: e.target.value })}
            className="w-full rounded-xl border border-rule px-3 py-2"
          >
            {PLACEMENTS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <AdminText label="Title" value={v.title ?? ""} onChange={(title) => setV({ ...v, title })} />
        <AdminText label="Image URL" value={v.image_url ?? ""} onChange={(image_url) => setV({ ...v, image_url })} />
        <AdminText label="Target URL" value={v.target_url ?? ""} onChange={(target_url) => setV({ ...v, target_url })} />
        <AdminArea label="HTML (optional)" value={v.html ?? ""} onChange={(html) => setV({ ...v, html })} rows={4} />
        <AdminText
          label="Starts at (ISO)"
          value={v.starts_at ?? ""}
          onChange={(starts_at) => setV({ ...v, starts_at })}
        />
        <AdminText label="Ends at (ISO)" value={v.ends_at ?? ""} onChange={(ends_at) => setV({ ...v, ends_at })} />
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
