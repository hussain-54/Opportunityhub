import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import {
  ALL_ROLES,
  canAssignRole,
  isSuperAdminRole,
  type UserRole,
} from "@/lib/roles";
import { writeAuditLog } from "@/lib/ops";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";

export const Route = createFileRoute("/internal-admin/users")({
  component: AdminUsers,
});

type Row = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
  created_at: string;
};

function AdminUsers() {
  const confirmDanger = useConfirmDanger();
  const { user, role: actorRole } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, created_at")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function changeRole(row: Row, next: UserRole) {
    if (row.id === user?.id && next !== row.role) {
      const ok = await confirmDanger({
        title: "Change your own role?",
        description: "You may lose admin access.",
        confirmLabel: "Change role",
      });
      if (!ok) return;
    }
    if (row.role === "super_admin" && !isSuperAdminRole(actorRole)) {
      toast.error("Only a super admin can change another super admin.");
      return;
    }
    if (!canAssignRole(actorRole, next)) {
      toast.error("You cannot assign that role.");
      return;
    }
    const { error } = await supabase.from("profiles").update({ role: next }).eq("id", row.id);
    if (error) return toast.error(error.message);
    await writeAuditLog({
      actorId: user?.id,
      action: "role_change",
      entity: "profiles",
      entityId: row.id,
      diff: { from: row.role, to: next, email: row.email },
    });
    toast.success(`Updated ${row.email || row.id.slice(0, 8)} → ${next}`);
    load();
  }

  const filtered = rows.filter((r) => {
    if (!q.trim()) return true;
    const hay = `${r.email ?? ""} ${r.full_name ?? ""} ${r.role}`.toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  });

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy">Users & roles</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Promote editors/authors or revoke access. Only super admins can assign super_admin.
          </p>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search email or name"
          className="rounded-xl border border-rule px-3 py-2 text-sm"
        />
      </div>

      {loading ? (
        <AdminListSkeleton />
      ) : (
        <div className="overflow-x-auto border border-rule bg-white">
          <table className="w-full text-sm">
            <thead className="bg-paper">
              <tr className="text-left font-mono text-[10px] font-bold uppercase tracking-widest text-ink-muted">
                <th className="p-3">User</th>
                <th className="p-3">Role</th>
                <th className="p-3">Joined</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-rule">
                  <td className="p-3">
                    <div className="font-semibold text-navy">{r.full_name || "—"}</div>
                    <div className="font-mono text-xs text-ink-muted">{r.email || r.id}</div>
                  </td>
                  <td className="p-3">
                    <select
                      value={r.role}
                      onChange={(e) => changeRole(r, e.target.value as UserRole)}
                      className="rounded-lg border border-rule px-2 py-1 text-xs"
                    >
                      {ALL_ROLES.map((role) => (
                        <option key={role} value={role} disabled={!canAssignRole(actorRole, role)}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3 font-mono text-xs text-ink-muted">
                    {new Date(r.created_at).toLocaleDateString()}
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
