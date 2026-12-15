import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";
import { isAdminRole } from "@/lib/roles";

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

async function assertAdmin() {
  const session = await getSessionFromRequest();
  if (!session || !isAdminRole(session.role)) throw new Error("Unauthorized");
  return session;
}

const listContactMessages = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const rows = await sql`
    select id, name, email, subject, message, status, created_at
    from contact_messages
    order by created_at desc
  `;
  return rows as Row[];
});

const updateContactStatus = createServerFn({ method: "POST" })
  .validator((data: { id: string; status: string }) => data)
  .handler(async ({ data }) => {
    await assertAdmin();
    const sql = getSql();
    await sql`
      update contact_messages
      set status = ${data.status}
      where id = ${data.id}::uuid
    `;
    return { ok: true as const };
  });

function AdminContact() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await listContactMessages();
      setRows(data ?? []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load messages.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function setStatus(id: string, status: string) {
    try {
      await updateContactStatus({ data: { id, status } });
      toast.success("Updated.");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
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
