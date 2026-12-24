import { createServerFn } from "@tanstack/react-start";
import { randomBytes, randomUUID } from "node:crypto";
import { requirePermission } from "@/lib/authorize";
import { getSql } from "@/lib/db";
import { writeAuditLog } from "@/lib/ops";
import { canAssignRole, isSuperAdminRole, type UserRole } from "@/lib/roles";

function tempPassword(): string {
  return `Fb-${randomBytes(9).toString("base64url")}!aA1`;
}

export const createStaffAccount = createServerFn({ method: "POST" })
  .validator((data: { email: string; name: string; role: UserRole }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("users.manage");
    const email = data.email.trim().toLowerCase();
    const name = data.name.trim() || email.split("@")[0] || "Staff";
    const role = data.role;
    if (!email.includes("@")) throw new Error("Valid email required.");
    if (!canAssignRole(session.role, role) || role === "user" || role === "super_admin") {
      throw new Error("You cannot create that role from this form.");
    }
    if (
      role !== "blogger" &&
      role !== "author" &&
      role !== "editor" &&
      role !== "admin" &&
      role !== "opportunity_manager"
    ) {
      throw new Error("Unsupported staff role.");
    }

    const sql = getSql();
    const existing = await sql`select id from "user" where lower(email) = ${email} limit 1`;
    if (existing[0]) throw new Error("An account with that email already exists.");

    const { hashPassword } = await import("better-auth/crypto");
    const password = tempPassword();
    const userId = randomUUID();
    const hash = await hashPassword(password);

    await sql`
      insert into "user" (id, name, email, "emailVerified", "twoFactorEnabled", "createdAt", "updatedAt")
      values (${userId}, ${name}, ${email}, true, false, now(), now())
    `;
    await sql`
      insert into account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
      values (${randomUUID()}, ${userId}, 'credential', ${userId}, ${hash}, now(), now())
    `;
    await sql`
      insert into profiles (id, email, role, full_name, must_change_password, can_publish_blog, suspended)
      values (${userId}, ${email}, ${role}::user_role, ${name}, true, false, false)
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "users.create_staff",
      entity: "profiles",
      entityId: null,
      diff: { email, role, targetId: userId },
    });
    return { ok: true as const, userId, email, role, temporaryPassword: password };
  });

export const setStaffSuspended = createServerFn({ method: "POST" })
  .validator((data: { id: string; suspended: boolean }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("users.manage");
    if (data.id === session.userId) throw new Error("You cannot suspend your own account.");
    const sql = getSql();
    const rows = await sql`select role from profiles where id = ${data.id} limit 1`;
    const role = (rows[0] as { role?: string } | undefined)?.role;
    if (!role) throw new Error("User not found.");
    if (role === "super_admin" && !isSuperAdminRole(session.role)) {
      throw new Error("Only a super admin can suspend another super admin.");
    }
    await sql`
      update profiles
      set suspended = ${data.suspended}, updated_at = now()
      where id = ${data.id}
    `;
    if (data.suspended) {
      await sql`delete from session where "userId" = ${data.id}`;
    }
    await writeAuditLog({
      actorId: session.userId,
      action: data.suspended ? "users.suspend" : "users.reactivate",
      entity: "profiles",
      diff: { targetId: data.id },
    });
    return { ok: true as const };
  });

export const resetStaffPassword = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("users.manage");
    const sql = getSql();
    const rows = await sql`select id, email, role from profiles where id = ${data.id} limit 1`;
    const profile = rows[0] as { id: string; email: string | null; role: string } | undefined;
    if (!profile) throw new Error("User not found.");
    if (profile.role === "super_admin" && data.id !== session.userId) {
      throw new Error("Reset another super admin from the bootstrap process.");
    }
    const { hashPassword } = await import("better-auth/crypto");
    const password = tempPassword();
    const hash = await hashPassword(password);
    const acct = await sql`
      select id from account where "userId" = ${data.id} and "providerId" = 'credential' limit 1
    `;
    if (acct[0]) {
      await sql`update account set password = ${hash}, "updatedAt" = now() where id = ${String(acct[0].id)}`;
    } else {
      await sql`
        insert into account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
        values (${randomUUID()}, ${data.id}, 'credential', ${data.id}, ${hash}, now(), now())
      `;
    }
    await sql`
      update profiles set must_change_password = true, updated_at = now() where id = ${data.id}
    `;
    await sql`delete from session where "userId" = ${data.id}`;
    await writeAuditLog({
      actorId: session.userId,
      action: "users.reset_password",
      entity: "profiles",
      diff: { targetId: data.id, email: profile.email },
    });
    return { ok: true as const, temporaryPassword: password };
  });

export const revokeStaffSessions = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("users.manage");
    if (data.id === session.userId) throw new Error("You cannot revoke your own sessions from this form.");
    const sql = getSql();
    await sql`delete from session where "userId" = ${data.id}`;
    await writeAuditLog({
      actorId: session.userId,
      action: "users.revoke_sessions",
      entity: "profiles",
      diff: { targetId: data.id },
    });
    return { ok: true as const };
  });

export const setBloggerPublishPermission = createServerFn({ method: "POST" })
  .validator((data: { id: string; canPublishBlog: boolean }) => data)
  .handler(async ({ data }) => {
    const session = await requirePermission("users.manage");
    const sql = getSql();
    await sql`
      update profiles
      set can_publish_blog = ${data.canPublishBlog}, updated_at = now()
      where id = ${data.id}
    `;
    await writeAuditLog({
      actorId: session.userId,
      action: "users.blog_publish_permission",
      entity: "profiles",
      diff: { targetId: data.id, canPublishBlog: data.canPublishBlog },
    });
    return { ok: true as const };
  });
