import { isAdminRole, isStaffRole, isSuperAdminRole, type UserRole } from "@/lib/roles";

export type Action =
  | "admin.access"
  | "content.publish"
  | "content.edit"
  | "content.delete"
  | "users.read"
  | "users.assign_role"
  | "users.manage"
  | "settings.write"
  | "audit.read"
  | "export.data"
  | "blog.access"
  | "blog.edit"
  | "blog.submit"
  | "blog.review"
  | "blog.publish"
  | "media.upload";

export type Resource = "admin" | "opportunity" | "blog" | "user" | "settings" | "audit" | "*";

type Actor = {
  id?: string | null;
  role?: string | null;
  aal?: "aal1" | "aal2" | string | null;
  /** Super Admin password-only access. Never treated as MFA. */
  previewPasswordOnly?: boolean;
  canPublishBlog?: boolean;
  suspended?: boolean;
};

/** MFA assurance, or the isolated Super Admin password-only policy. */
function hasAdminStepUp(actor: Actor): boolean {
  if (actor.aal === "aal2") return true;
  return actor.previewPasswordOnly === true && isSuperAdminRole(actor.role);
}

/** Deny-by-default central permission check. */
export function can(
  actor: Actor | null | undefined,
  action: Action,
  _resource: Resource = "*",
): boolean {
  if (!actor?.role) return false;
  if (actor.suspended) return false;
  const role = actor.role as UserRole;

  switch (action) {
    case "admin.access":
      return isStaffRole(role) && role !== "blogger" && hasAdminStepUp(actor);
    case "content.publish":
      return (isAdminRole(role) || role === "editor") && hasAdminStepUp(actor);
    case "content.edit":
      return (
        (isAdminRole(role) || role === "editor" || role === "author") &&
        (hasAdminStepUp(actor) || role === "author")
      );
    case "content.delete":
      return isAdminRole(role) && hasAdminStepUp(actor);
    case "users.read":
      return isAdminRole(role) && hasAdminStepUp(actor);
    case "users.assign_role":
      return isSuperAdminRole(role) && hasAdminStepUp(actor);
    case "users.manage":
      return isSuperAdminRole(role) && hasAdminStepUp(actor);
    case "settings.write":
      return isAdminRole(role) && hasAdminStepUp(actor);
    case "audit.read":
      return isAdminRole(role) && hasAdminStepUp(actor);
    case "export.data":
      return isAdminRole(role) && hasAdminStepUp(actor);
    case "blog.access":
      return (
        (isAdminRole(role) || role === "editor" || role === "blogger" || role === "author") &&
        hasAdminStepUp(actor)
      );
    case "blog.edit":
      return (
        (isAdminRole(role) || role === "editor" || role === "blogger" || role === "author") &&
        hasAdminStepUp(actor)
      );
    case "blog.submit":
      return (role === "blogger" || role === "author") && hasAdminStepUp(actor);
    case "blog.review":
      return isAdminRole(role) && hasAdminStepUp(actor);
    case "blog.publish":
      if (!hasAdminStepUp(actor)) return false;
      if (isAdminRole(role) || role === "editor") return true;
      return (role === "blogger" || role === "author") && actor.canPublishBlog === true;
    case "media.upload":
      return (
        (isAdminRole(role) || role === "editor" || role === "blogger" || role === "author") &&
        hasAdminStepUp(actor)
      );
    default:
      return false;
  }
}

export function assertCan(actor: Actor | null | undefined, action: Action, resource?: Resource) {
  if (!can(actor, action, resource)) {
    throw new Error("Forbidden");
  }
}
