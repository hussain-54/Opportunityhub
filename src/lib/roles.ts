export type UserRole =
  | "super_admin"
  | "admin"
  | "editor"
  | "author"
  | "blogger"
  | "opportunity_manager"
  | "user";

export const ALL_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "editor",
  "author",
  "blogger",
  "opportunity_manager",
  "user",
] as const;

export const ADMIN_ROLES: readonly UserRole[] = ["admin", "super_admin"] as const;
export const STAFF_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "editor",
  "author",
  "blogger",
  "opportunity_manager",
] as const;
export const CONSOLE_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "editor",
  "opportunity_manager",
] as const;
export const OPPORTUNITY_STAFF_ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "opportunity_manager",
] as const;
export const BLOGGER_ROLES: readonly UserRole[] = ["blogger", "author"] as const;

export function isAdminRole(role: string | null | undefined): boolean {
  return !!role && (ADMIN_ROLES as readonly string[]).includes(role);
}

export function isConsoleRole(role: string | null | undefined): boolean {
  return !!role && (CONSOLE_ROLES as readonly string[]).includes(role);
}

export function isOpportunityStaff(role: string | null | undefined): boolean {
  return !!role && (OPPORTUNITY_STAFF_ROLES as readonly string[]).includes(role);
}

export function isEditorRole(role: string | null | undefined): boolean {
  return role === "editor";
}

export function isSuperAdminRole(role: string | null | undefined): boolean {
  return role === "super_admin";
}

export function isStaffRole(role: string | null | undefined): boolean {
  return !!role && (STAFF_ROLES as readonly string[]).includes(role);
}

export function isBloggerRole(role: string | null | undefined): boolean {
  return !!role && (BLOGGER_ROLES as readonly string[]).includes(role);
}

export function isEditorialStaff(role: string | null | undefined): boolean {
  return isAdminRole(role) || role === "editor" || isBloggerRole(role);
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
