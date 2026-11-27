import type { Database } from "@/integrations/supabase/types";

export type UserRole = Database["public"]["Enums"]["user_role"];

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

export function isStaffRole(role: string | null | undefined): boolean {
  return !!role && (STAFF_ROLES as readonly string[]).includes(role);
}

export function normalizeRole(role: string | null | undefined): UserRole {
  if (role && (STAFF_ROLES as readonly string[]).includes(role)) {
    return role as UserRole;
  }
  if (role === "user") return "user";
  return "user";
}
