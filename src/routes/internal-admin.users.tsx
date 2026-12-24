import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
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
import { getSql } from "@/lib/db";
import { requirePermission } from "@/lib/authorize";
import {
  createStaffAccount,
  resetStaffPassword,
  setBloggerPublishPermission,
  setStaffSuspended,
  revokeStaffSessions,
} from "@/lib/staff-account-fns";

export const Route = createFileRoute("/internal-admin/users")({
  component: AdminUsers,
});

type Row = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
  created_at: string;
  suspended?: boolean;
  can_publish_blog?: boolean;
};

const listProfiles = createServerFn({ method: "GET" }).handler(async () => {
  await requirePermission("users.read");
  const sql = getSql();
  try {
    const rows = await sql`
      select id, email, full_name, role, created_at, suspended, can_publish_blog
      from profiles
      order by created_at desc
    `;
    return rows as Row[];
  } catch {
    const rows = await sql`
      select id, email, full_name, role, created_at
      from profiles
      order by created_at desc
    `;
    return rows as Row[];
  }
});

const updateProfileRole = createServerFn({ method: "POST" })
  .validator((data: { id: string; role: UserRole; from: UserRole; email: string | null }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("users.assign_role");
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
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("blogger");
  const [oneTimePassword, setOneTimePassword] = useState<string | null>(null);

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

      {isSuperAdminRole(actorRole) && (
        <form
          className="mb-6 grid gap-3 border border-rule bg-white p-4 md:grid-cols-4"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const result = await createStaffAccount({
                data: { email: newEmail, name: newName, role: newRole },
              });
              setOneTimePassword(result.temporaryPassword);
              setNewEmail("");
              setNewName("");
              toast.success(`Created ${result.email}. Copy the temporary password now.`);
              load();
            } catch (err: unknown) {
              toast.error(err instanceof Error ? err.message : "Could not create account.");
            }
          }}
        >
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full name" className="border border-rule px-3 py-2 text-sm" />
          <input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Email" type="email" required className="border border-rule px-3 py-2 text-sm" />
          <select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)} className="border border-rule px-3 py-2 text-sm">
            <option value="blogger">blogger</option>
            <option value="author">author</option>
            <option value="editor">editor</option>
            <option value="opportunity_manager">opportunity_manager</option>
            <option value="admin">admin</option>
          </select>
          <button type="submit" className="bg-navy px-4 py-2 text-xs uppercase text-white">Create staff</button>
        </form>
      )}
      {oneTimePassword && (
        <p className="mb-4 border border-rule bg-paper p-3 font-mono text-xs">
          Temporary password (shown once): {oneTimePassword}
        </p>
      )}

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
                <th className="p-3">Actions</th>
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
                    {r.suspended ? " · suspended" : ""}
                  </td>
                  <td className="p-3 text-right text-xs">
                    {isSuperAdminRole(actorRole) && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          className="text-bridge"
                          onClick={async () => {
                            try {
                              const result = await resetStaffPassword({ data: { id: r.id } });
                              setOneTimePassword(result.temporaryPassword);
                              toast.success("Password reset. Copy the temporary password now.");
                            } catch (err: unknown) {
                              toast.error(err instanceof Error ? err.message : "Reset failed.");
                            }
                          }}
                        >
                          Reset password
                        </button>
                        <button
                          type="button"
                          className="text-bridge"
                          onClick={async () => {
                            try {
                              await setStaffSuspended({ data: { id: r.id, suspended: !r.suspended } });
                              load();
                            } catch (err: unknown) {
                              toast.error(err instanceof Error ? err.message : "Update failed.");
                            }
                          }}
                        >
                          {r.suspended ? "Reactivate" : "Suspend"}
                        </button>
                        <button
                          type="button"
                          className="text-bridge"
                          onClick={async () => {
                            try {
                              await revokeStaffSessions({ data: { id: r.id } });
                              toast.success("Sessions revoked.");
                            } catch (err: unknown) {
                              toast.error(err instanceof Error ? err.message : "Could not revoke sessions.");
                            }
                          }}
                        >
                          Revoke sessions
                        </button>
                        {(r.role === "blogger" || r.role === "author") && (
                          <button
                            type="button"
                            className="text-bridge"
                            onClick={async () => {
                              try {
                                await setBloggerPublishPermission({
                                  data: { id: r.id, canPublishBlog: !r.can_publish_blog },
                                });
                                load();
                              } catch (err: unknown) {
                                toast.error(err instanceof Error ? err.message : "Update failed.");
                              }
                            }}
                          >
                            {r.can_publish_blog ? "Revoke publish" : "Grant publish"}
                          </button>
                        )}
                      </div>
                    )}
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
