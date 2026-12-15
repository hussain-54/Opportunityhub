import { can, type Action, type Resource } from "@/lib/permissions";
import { isAdminRole, isStaffRole } from "@/lib/roles";
import { getSessionFromRequest } from "@/lib/session";

export type AdminAuthOk = {
  userId: string;
  role: string;
  aal: "aal1" | "aal2" | string;
};

/**
 * Validate cookie session for an administrative API call.
 * Deny-by-default: requires staff/admin role, MFA (aal2) for privileged actions,
 * and an explicit permission via `can()` when `action` is provided.
 */
export async function requireAdminFromRequest(
  request: Request,
  opts?: { action?: Action; resource?: Resource; allowStaff?: boolean },
): Promise<AdminAuthOk | Response> {
  const session = await getSessionFromRequest(request);
  if (!session?.userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = session.role;
  const allowStaff = opts?.allowStaff === true;
  if (allowStaff ? !isStaffRole(role) : !isAdminRole(role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const aal = session.mfaVerified ? "aal2" : "aal1";
  const action = opts?.action ?? "admin.access";
  const resource = opts?.resource ?? "*";
  if (!can({ id: session.userId, role, aal }, action, resource)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  return { userId: session.userId, role, aal };
}
