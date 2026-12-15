import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/use-auth";
import {
  ALL_ROLES,
  canAssignRole,
  isAdminRole,
  isSuperAdminRole,
  type UserRole,
} from "@/lib/roles";
import { writeAuditLog } from "@/lib/ops";
import { AdminListSkeleton } from "@/components/admin/AdminListSkeleton";
import { useConfirmDanger } from "@/components/admin/ConfirmDanger";
import { getSql } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/session";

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

async function assertAdmin() {
  const session = await getSessionFromRequest();
  if (!session || !isAdminRole(session.role)) throw new Error("Unauthorized");
  return session;
}

const listProfiles = createServerFn({ method: "GET" }).handler(async () => {
  await assertAdmin();
  const sql = getSql();
  const rows = await sql`
    select id, email, full_name, role, created_at
    from profiles
    order by created_at desc
  `;
  return rows as Row[];
});

const updateProfileRole = createServerFn({ method: "POST" })
  .validator((data: { id: string; role: UserRole; from: UserRole; email: string | null }) => data)
  .handler(async ({ data }) => {
    const session = await assertAdmin();
    if (data.from === "super_admin" && !isSuperAdminRole(session.role)) {
      throw new Error("Only a super admin can change another super admin.");
    }
    if (!canAssignRole(session.role, data.role)) {
      throw new Error("You cannot assign that role.");
    }
    const sql = getSql();
    await sql`
      update profiles
      set role = ${data.role}::user_role, updated_at = now()
      where id = ${data.id}
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "role_change",
      entity: "profiles",
      entityId: null,
      diff: { from: data.from, to: data.role, email: data.email, targetId: data.id },
    });
    return { ok: true as const };
  });

function AdminUsers() {
  const confirmDanger = useConfirmDanger();
  const { user, role: actorRole } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  async function load() {
    setLoading(true);
    try {
      const data = await listProfiles();
      setRows(data ?? []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load users.");
      setRows([]);
    } finally {
      setLoading(false);
    }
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
    try {
      await updateProfileRole({
        data: { id: row.id, role: next, from: row.role, email: row.email },
      });
      toast.success(`Updated ${row.email || row.id.slice(0, 8)} → ${next}`);
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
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
