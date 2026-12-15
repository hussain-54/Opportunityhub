import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";
import { isAdminRole } from "@/lib/roles";

export const Route = createFileRoute("/internal-admin/audit")({
  component: AdminAudit,
});

type Row = {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  actor_id: string | null;
  created_at: string;
};

async function assertAdmin() {
  const session = await getSessionFromRequest();
  if (!session || !isAdminRole(session.role)) throw new Error("Unauthorized");
  return session;
}

const listAuditLogs = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const rows = await sql`
    select id, action, entity, entity_id, actor_id, created_at
    from audit_logs
    order by created_at desc
    limit 100
  `;
  return rows.map((r) => ({
    id: String(r.id),
    action: String(r.action),
    entity: String(r.entity),
    entity_id: r.entity_id == null ? null : String(r.entity_id),
    actor_id: r.actor_id == null ? null : String(r.actor_id),
    created_at: String(r.created_at),
  })) satisfies Row[];
});

function AdminAudit() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listAuditLogs()
      .then((data) => setRows(data ?? []))
      .catch((err: unknown) => {
        toast.error(err instanceof Error ? err.message : "Failed to load audit log.");
        setRows([]);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-navy">Audit log</h2>
      <p className="mt-1 text-sm text-ink-muted">Recent admin create/update actions.</p>
      {loading ? (
        <p className="mt-6 text-ink-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="mt-6 text-ink-muted">No audit entries yet.</p>
      ) : (
        <div className="mt-6 overflow-x-auto border border-rule bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">When</th>
                <th className="p-3">Action</th>
                <th className="p-3">Entity</th>
                <th className="p-3">Actor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-mono text-xs text-ink-muted">
                    {new Date(r.created_at).toLocaleString()}
                  </td>
                  <td className="p-3 font-semibold text-navy">{r.action}</td>
                  <td className="p-3 font-mono text-xs">
                    {r.entity}
                    {r.entity_id ? ` · ${r.entity_id.slice(0, 8)}` : ""}
                  </td>
                  <td className="p-3 font-mono text-xs text-ink-muted">
                    {r.actor_id ? r.actor_id.slice(0, 8) : "—"}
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
