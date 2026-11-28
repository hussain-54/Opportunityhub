import { isAdminRole, isStaffRole, isSuperAdminRole, type UserRole } from "@/lib/roles";

export type Action =
  | "admin.access"
  | "content.publish"
  | "content.edit"
  | "content.delete"
  | "users.read"
  | "users.assign_role"
  | "settings.write"
  | "audit.read"
  | "export.data";

export type Resource =
  | "admin"
  | "opportunity"
  | "blog"
  | "user"
  | "settings"
  | "audit"
  | "*";

type Actor = {
  id?: string | null;
  role?: string | null;
  aal?: "aal1" | "aal2" | string | null;
};

/** Deny-by-default central permission check. */
export function can(actor: Actor | null | undefined, action: Action, _resource: Resource = "*"): boolean {
  if (!actor?.role) return false;
  const role = actor.role as UserRole;

  switch (action) {
    case "admin.access":
      return isStaffRole(role) && actor.aal === "aal2";
    case "content.publish":
      return (isAdminRole(role) || role === "editor") && actor.aal === "aal2";
    case "content.edit":
      return isStaffRole(role) && (actor.aal === "aal2" || role === "author");
    case "content.delete":
      return isAdminRole(role) && actor.aal === "aal2";
    case "users.read":
      return isAdminRole(role) && actor.aal === "aal2";
    case "users.assign_role":
      return isSuperAdminRole(role) && actor.aal === "aal2";
    case "settings.write":
      return isAdminRole(role) && actor.aal === "aal2";
    case "audit.read":
      return isAdminRole(role) && actor.aal === "aal2";
    case "export.data":
      return isAdminRole(role) && actor.aal === "aal2";
    default:
      return false;
  }
}

export function assertCan(actor: Actor | null | undefined, action: Action, resource?: Resource) {
  if (!can(actor, action, resource)) {
    throw new Error("Forbidden");
  }
}
