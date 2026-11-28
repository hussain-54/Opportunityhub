import type { Database } from "@/integrations/supabase/types";

export type UserRole = Database["public"]["Enums"]["user_role"];

export const ALL_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "editor",
  "author",
  "user",
] as const;

export const ADMIN_ROLES: readonly UserRole[] = ["admin", "super_admin"] as const;
export const STAFF_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "editor",
  "author",
] as const;

export function isAdminRole(role: string | null | undefined): boolean {
  return !!role && (ADMIN_ROLES as readonly string[]).includes(role);
}

export function isSuperAdminRole(role: string | null | undefined): boolean {
  return role === "super_admin";
}

export function isStaffRole(role: string | null | undefined): boolean {
  return !!role && (STAFF_ROLES as readonly string[]).includes(role);
}

export function normalizeRole(role: string | null | undefined): UserRole {
  if (role && (ALL_ROLES as readonly string[]).includes(role as UserRole)) {
    return role as UserRole;
  }
  return "user";
}

/** Who may assign which roles. Only super_admin can grant/revoke super_admin. */
export function canAssignRole(
  actorRole: string | null | undefined,
  targetRole: UserRole,
): boolean {
  if (!isAdminRole(actorRole)) return false;
  if (targetRole === "super_admin") return isSuperAdminRole(actorRole);
  return true;
}
