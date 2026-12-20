import { type Action, type Resource } from "@/lib/permissions";
import { AuthzError, requirePermission, aalFromSession } from "@/lib/authorize";

export type AdminAuthOk = {
  userId: string;
  role: string;
  aal: "aal1" | "aal2" | string;
};

/**
 * Validate cookie session for an administrative API call.
 * Deny-by-default via requirePermission (role + session MFA assurance).
 */
export async function requireAdminFromRequest(
  request: Request,
  opts?: { action?: Action; resource?: Resource; allowStaff?: boolean },
): Promise<AdminAuthOk | Response> {
  try {
    const action = opts?.action ?? "admin.access";
    const resource = opts?.resource ?? "*";
    // admin.access already allows staff+aal2; allowStaff is retained for call-site clarity.
    void opts?.allowStaff;
    const session = await requirePermission(action, resource, request);
    return {
      userId: session.userId,
      role: session.role,
      aal: aalFromSession(session),
    };
  } catch (err) {
    if (err instanceof AuthzError) {
      return Response.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
}
