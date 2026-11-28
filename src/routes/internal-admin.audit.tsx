import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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
  diff: unknown;
};

function AdminAudit() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        setRows((data as Row[]) ?? []);
        setLoading(false);
      });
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
