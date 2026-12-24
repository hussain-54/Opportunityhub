import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { requireOpportunityStaff } from "@/lib/authorize";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Plus } from "lucide-react";
import { getSql } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { AdminModal, AdminSelect, AdminText } from "@/components/admin/AdminFields";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

export const Route = createFileRoute("/internal-admin/countries")({
  component: AdminCountries,
});

type Row = {
  id: string;
  name: string;
  slug: string;
  iso2: string;
  region_id: string | null;
  regions?: { name: string } | null;
};
type RegionOpt = { id: string; name: string };

const listCountriesPage = createServerFn({ method: "GET" }).handler(async () => {
  await requireOpportunityStaff();
  const sql = getSql();
  const [countryRows, regionRows] = await Promise.all([
    sql`
      select
        c.id,
        c.name,
        c.slug,
        c.iso2,
        c.region_id,
        r.name as region_name
      from countries c
      left join regions r on r.id = c.region_id
      order by c.name asc
    `,
    sql`
      select id, name
      from regions
      order by sort_order asc
    `,
  ]);
  const rows: Row[] = countryRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    iso2: String(r.iso2),
    region_id: r.region_id == null ? null : String(r.region_id),
    regions: r.region_name == null ? null : { name: String(r.region_name) },
  }));
  const regions: RegionOpt[] = regionRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
  }));
  return { rows, regions };
});

const deleteCountry = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    const sql = getSql();
    await sql`delete from countries where id = ${data.id}`;
    return { ok: true as const };
  });

const upsertCountry = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id?: string;
      name: string;
      slug: string;
      iso2: string;
      region_id: string | null;
    }) => data,
  )
  .handler(async ({ data }) => {
    await requireOpportunityStaff();
    const sql = getSql();
    if (data.id) {
      await sql`
        update countries
        set
          name = ${data.name},
          slug = ${data.slug},
          iso2 = ${data.iso2},
          region_id = ${data.region_id}
        where id = ${data.id}
      `;
    } else {
      await sql`
        insert into countries (name, slug, iso2, region_id)
        values (${data.name}, ${data.slug}, ${data.iso2}, ${data.region_id})
      `;
    }
    return { ok: true as const };
  });

function AdminCountries() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Row[]>([]);
  const [regions, setRegions] = useState<RegionOpt[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await listCountriesPage();
      setRows(data.rows);
      setRegions(data.regions);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load countries.");
      setRows([]);
      setRegions([]);
    }
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);

  async function onDelete(id: string) {
    const ok = await confirmDanger({
      title: "Delete this country?",
      description: "This cannot be undone.",
    });
    if (!ok) return;
    try {
      await deleteCountry({ data: { id } });
      toast.success("Deleted.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-navy">Countries</h2>
        <button
          type="button"
          onClick={() => setEditing({ name: "", slug: "", iso2: "", region_id: null })}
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
                <th className="p-3">ISO2</th>
                <th className="p-3">Region</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-semibold text-navy">{r.name}</td>
                  <td className="p-3 font-mono text-xs">{r.iso2}</td>
                  <td className="p-3 text-ink-muted">{r.regions?.name ?? "—"}</td>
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
        <CountryEditor
          value={editing}
          regions={regions}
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

function CountryEditor({
  value,
  regions,
  onClose,
  onSaved,
}: {
  value: Partial<Row>;
  regions: RegionOpt[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const isNew = !v.id;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!v.name || !v.iso2) return toast.error("Name and ISO2 required.");
    setBusy(true);
    try {
      await upsertCountry({
        data: {
          id: v.id,
          name: v.name,
          slug: v.slug || slugify(v.name),
          iso2: v.iso2.toUpperCase().slice(0, 2),
          region_id: v.region_id || null,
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
    <AdminModal title={isNew ? "New country" : "Edit country"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <AdminText
          label="Name"
          value={v.name ?? ""}
          onChange={(t) => setV({ ...v, name: t, slug: v.slug || slugify(t) })}
          required
        />
        <AdminText label="Slug" value={v.slug ?? ""} onChange={(t) => setV({ ...v, slug: slugify(t) })} required />
        <AdminText
          label="ISO2"
          value={v.iso2 ?? ""}
          onChange={(t) => setV({ ...v, iso2: t.toUpperCase() })}
          required
        />
        <AdminSelect
          label="Region"
          value={v.region_id ?? ""}
          onChange={(t) => setV({ ...v, region_id: t || null })}
        >
          <option value="">None</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </AdminSelect>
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
