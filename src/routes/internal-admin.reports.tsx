import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/internal-admin/reports")({
  component: AdminReports,
});

type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

type Row = {
  id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  reporter_email: string | null;
  created_at: string;
  opportunity_id: string | null;
  opportunities?: { slug: string; title: string } | null;
};

function AdminReports() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | ReportStatus>("open");

  async function load() {
    setLoading(true);
    let q = supabase
      .from("reports")
      .select("*, opportunities(slug,title)")
      .order("created_at", { ascending: false });
    if (filter !== "all") q = q.eq("status", filter);
    const { data, error } = await q;
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [filter]);

  async function setStatus(id: string, status: ReportStatus) {
    const { error } = await supabase
      .from("reports")
      .update({
        status,
        resolved_at: status === "resolved" || status === "dismissed" ? new Date().toISOString() : null,
      })
      .eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${status}.`);
    load();
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-navy">Reports</h2>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
          className="rounded-xl border border-rule bg-white px-3 py-2 text-sm"
        >
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="reviewing">Reviewing</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </div>

      {loading ? (
        <p className="text-ink-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-ink-muted">No reports in this filter.</p>
      ) : (
        <div className="overflow-x-auto border border-rule bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">Listing</th>
                <th className="p-3">Reason</th>
                <th className="p-3">Status</th>
                <th className="p-3">When</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule align-top">
                  <td className="p-3">
                    {r.opportunities ? (
                      <Link
                        to="/opportunity/$slug"
                        params={{ slug: r.opportunities.slug }}
                        className="font-semibold text-navy hover:text-bridge"
                      >
                        {r.opportunities.title}
                      </Link>
                    ) : (
                      <span className="text-ink-muted">—</span>
                    )}
                    {r.details && <p className="mt-1 text-xs text-ink-muted">{r.details}</p>}
                  </td>
                  <td className="p-3 text-navy">{r.reason}</td>
                  <td className="p-3 font-mono text-[10px] uppercase">{r.status}</td>
                  <td className="p-3 text-ink-muted">{new Date(r.created_at).toLocaleDateString()}</td>
                  <td className="space-x-2 whitespace-nowrap p-3 text-right">
                    <button
                      type="button"
                      onClick={() => setStatus(r.id, "reviewing")}
                      className="text-xs font-semibold text-bridge"
                    >
                      Review
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus(r.id, "resolved")}
                      className="text-xs font-semibold text-success"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus(r.id, "dismissed")}
                      className="text-xs font-semibold text-ink-muted"
                    >
                      Dismiss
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
