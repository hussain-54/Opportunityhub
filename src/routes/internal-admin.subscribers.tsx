import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Search, Trash2, Users } from "lucide-react";
import { formatDate } from "@/lib/format";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";
import { getSql } from "@/lib/db";
import { requireAdminMfa } from "@/lib/authorize";

export const Route = createFileRoute("/internal-admin/subscribers")({
  component: AdminSubscribers,
});

interface Subscriber {
  id: string;
  email: string;
  first_name: string | null;
  source: string;
  created_at: string;
  status?: string | null;
}

async function assertAdmin() {
  return requireAdminMfa();
}

const listSubscribers = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const rows = await sql`
    select id, email, first_name, source, created_at, status
    from newsletter_subscribers
    order by created_at desc
  `;
  return rows as Subscriber[];
});

const deleteSubscriber = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await assertAdmin();
    const sql = getSql();
    await sql`
      update newsletter_subscribers
      set status = 'unsubscribed', unsubscribed_at = now()
      where id = ${data.id}::uuid
    `;
    return { ok: true as const };
  });

function AdminSubscribers() {
  const confirmDanger = useConfirmDanger();
  const [rows, setRows] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  async function load() {
    setLoading(true);
    try {
      const data = await listSubscribers();
      setRows(data ?? []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load subscribers.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.email.toLowerCase().includes(q) ||
        (r.first_name ?? "").toLowerCase().includes(q) ||
        (r.source ?? "").toLowerCase().includes(q) ||
        (r.status ?? "").toLowerCase().includes(q),
    );
  }, [rows, query]);

  async function onDelete(id: string, email: string) {
    const ok = await confirmDanger({
      title: "Remove subscriber?",
      description: `Remove ${email} from the briefing list?`,
      confirmLabel: "Remove",
    });
    if (!ok) return;
    try {
      await deleteSubscriber({ data: { id } });
      toast.success("Subscriber removed.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Remove failed.");
    }
  }

  function exportCsv() {
    const header = ["email", "first_name", "source", "status", "created_at"];
    const lines = [
      header.join(","),
      ...filtered.map((r) =>
        [r.email, r.first_name ?? "", r.source, r.status ?? "", r.created_at]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `futurebridge-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="font-serif text-2xl font-bold text-navy">Subscribers</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {rows.length} {rows.length === 1 ? "person" : "people"} on The Briefing list.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          className="border border-rule px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-navy hover:border-navy disabled:opacity-50"
        >
          Export CSV
        </button>
      </div>

      <div className="mb-4 flex items-center gap-2 border border-rule bg-white px-3 py-2 max-w-md">
        <Search className="h-4 w-4 text-ink-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search email, name, or source"
          className="flex-1 outline-none text-sm py-1"
        />
      </div>

      {loading ? (
        <AdminListSkeleton />
      ) : filtered.length === 0 ? (
        <div className="border border-rule bg-white p-12 text-center">
          <Users className="mx-auto h-8 w-8 text-bridge" />
          <p className="mt-4 font-serif text-xl text-navy">No subscribers match.</p>
        </div>
      ) : (
        <div className="border border-rule bg-white overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">Email</th>
                <th className="p-3">Name</th>
                <th className="p-3">Source</th>
                <th className="p-3">Status</th>
                <th className="p-3">Joined</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 text-navy">{r.email}</td>
                  <td className="p-3 text-ink-muted">{r.first_name || "—"}</td>
                  <td className="p-3 font-mono text-[10px] uppercase tracking-wider text-ink-muted">{r.source}</td>
                  <td className="p-3 font-mono text-[10px] uppercase tracking-wider text-ink-muted">{r.status || "confirmed"}</td>
                  <td className="p-3 text-ink-muted">{formatDate(r.created_at)}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDelete(r.id, r.email)}
                      className="p-2 text-danger hover:opacity-70"
                      aria-label={`Remove ${r.email}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
