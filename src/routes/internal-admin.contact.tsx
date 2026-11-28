import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/internal-admin/contact")({
  component: AdminContact,
});

type Row = {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: string;
  created_at: string;
};

function AdminContact() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("contact_messages").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Updated.");
    load();
  }

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-navy">Contact inbox</h2>
      {loading ? (
        <p className="mt-6 text-ink-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="mt-6 text-ink-muted">No messages.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {rows.map((r) => (
            <article key={r.id} className="border border-rule bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-navy">{r.subject || "No subject"}</h3>
                  <p className="text-sm text-ink-muted">
                    {r.name} · {r.email} · {new Date(r.created_at).toLocaleString()}
                  </p>
                </div>
                <select
                  value={r.status}
                  onChange={(e) => setStatus(r.id, e.target.value)}
                  className="rounded-lg border border-rule px-2 py-1 text-xs"
                >
                  <option value="open">Open</option>
                  <option value="resolved">Resolved</option>
                  <option value="spam">Spam</option>
                </select>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm text-ink">{r.message}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
