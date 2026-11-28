import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Send, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminModal, AdminText, AdminSelect } from "@/components/admin/AdminFields";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { writeAuditLog } from "@/lib/ops";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/internal-admin/newsletters")({
  component: AdminNewsletters,
});

type Status = "draft" | "scheduled" | "sending" | "sent" | "failed";

type Row = {
  id: string;
  subject: string;
  preview_text: string | null;
  content_html: string;
  status: Status;
  scheduled_for: string | null;
  sent_at: string | null;
  recipient_count: number;
  error_message: string | null;
};

function AdminNewsletters() {
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Partial<Row> | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase.from("newsletters").select("*").order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy">Newsletters</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Compose drafts, schedule sends. Cron + Resend deliver scheduled campaigns.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              subject: "",
              preview_text: "",
              content_html: "<p></p>",
              status: "draft",
              scheduled_for: "",
            })
          }
          className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-white hover:bg-bridge"
        >
          <Plus className="h-3 w-3" /> New
        </button>
      </div>
      {loading ? (
        <AdminListSkeleton />
      ) : rows.length === 0 ? (
        <p className="text-ink-muted">No campaigns yet.</p>
      ) : (
        <div className="overflow-x-auto border border-rule bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">Subject</th>
                <th className="p-3">Status</th>
                <th className="p-3">Scheduled / Sent</th>
                <th className="p-3">Recipients</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3 font-semibold text-navy">{r.subject}</td>
                  <td className="p-3 font-mono text-xs">{r.status}</td>
                  <td className="p-3 font-mono text-xs text-ink-muted">
                    {r.sent_at || r.scheduled_for || "—"}
                  </td>
                  <td className="p-3 font-mono text-xs">{r.recipient_count}</td>
                  <td className="p-3 text-right">
                    <button type="button" onClick={() => setEditing(r)} className="p-2 text-navy hover:text-bridge">
                      <Pencil className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <NewsletterEditor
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

function NewsletterEditor({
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

  async function save(status?: Status) {
    if (!v.subject?.trim()) {
      toast.error("Subject required");
      return;
    }
    setBusy(true);
    const nextStatus = status ?? (v.status as Status) ?? "draft";
    const payload = {
      subject: v.subject.trim(),
      preview_text: v.preview_text || null,
      content_html: v.content_html || "",
      status: nextStatus,
      scheduled_for: nextStatus === "scheduled" ? v.scheduled_for || new Date().toISOString() : v.scheduled_for || null,
      created_by: user?.id ?? null,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = isNew
      ? await supabase.from("newsletters").insert(payload).select("id").single()
      : await supabase.from("newsletters").update(payload).eq("id", v.id!).select("id").single();
    setBusy(false);
    if (error) return toast.error(error.message);
    await writeAuditLog({
      actorId: user?.id,
      action: isNew ? "create" : "update",
      entity: "newsletters",
      entityId: data?.id,
      diff: payload,
    });
    toast.success(nextStatus === "scheduled" ? "Scheduled." : "Saved.");
    onSaved();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    await save();
  }

  async function sendTest() {
    if (!v.subject?.trim()) {
      toast.error("Subject required");
      return;
    }
    const to = user?.email;
    if (!to) {
      toast.error("Sign in with an email to receive the test.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Not authenticated");
      const res = await fetch("/api/newsletters/test-send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to,
          subject: v.subject,
          html: v.content_html || "",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; id?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      toast.success(`Test sent to ${to}`);
    } catch (err: any) {
      toast.error(err?.message ?? "Test send failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminModal title={isNew ? "New newsletter" : "Edit newsletter"} onClose={onClose} wide>
      <form onSubmit={onSubmit} className="space-y-4">
        <AdminText label="Subject" value={v.subject ?? ""} onChange={(subject) => setV({ ...v, subject })} required />
        <AdminText
          label="Preview text"
          value={v.preview_text ?? ""}
          onChange={(preview_text) => setV({ ...v, preview_text })}
        />
        <AdminSelect
          label="Status"
          value={(v.status as string) ?? "draft"}
          onChange={(status) => setV({ ...v, status: status as Status })}
        >
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
        </AdminSelect>
        <AdminText
          label="Scheduled for (ISO)"
          value={v.scheduled_for ?? ""}
          onChange={(scheduled_for) => setV({ ...v, scheduled_for })}
        />
        <div>
          <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">Body</p>
          <RichTextEditor value={v.content_html ?? ""} onChange={(content_html) => setV({ ...v, content_html })} />
        </div>
        {v.error_message && <p className="text-sm text-danger">{v.error_message}</p>}
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-bridge disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save draft"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => save("scheduled")}
            className="inline-flex items-center gap-2 rounded-xl border border-rule px-4 py-2 text-sm font-semibold text-navy hover:border-bridge disabled:opacity-60"
          >
            <Send className="h-4 w-4" /> Schedule send
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendTest()}
            className="inline-flex items-center gap-2 rounded-xl border border-rule px-4 py-2 text-sm font-semibold text-navy hover:border-bridge disabled:opacity-60"
          >
            <Mail className="h-4 w-4" /> Send test to me
          </button>
        </div>
      </form>
    </AdminModal>
  );
}
