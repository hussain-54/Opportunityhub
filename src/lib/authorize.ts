import { can, type Action, type Resource } from "@/lib/permissions";
import { isAdminRole, isConsoleRole, isOpportunityStaff, isStaffRole, type UserRole } from "@/lib/roles";
import type { AppSession } from "@/lib/session";

export class AuthzError extends Error {
  readonly status: 401 | 403;
  readonly code: string;

  constructor(status: 401 | 403, code: string, message?: string) {
    super(message ?? code);
    this.name = "AuthzError";
    this.status = status;
    this.code = code;
  }
}

export function aalFromSession(session: AppSession): "aal1" | "aal2" {
  return session.mfaVerified ? "aal2" : "aal1";
}

export function actorFromSession(session: AppSession) {
  return {
    id: session.userId,
    role: session.role as UserRole,
    aal: aalFromSession(session),
    previewPasswordOnly: Boolean(session.previewPasswordOnly),
    canPublishBlog: Boolean(session.canPublishBlog),
    suspended: Boolean(session.suspended),
  };
}

function assertNotSuspended(session: AppSession): void {
  if (session.suspended) {
    throw new AuthzError(403, "suspended", "Account suspended");
  }
}

function adminSessionAllowed(session: AppSession): boolean {
  if (session.mfaVerified) return true;
  return Boolean(session.previewPasswordOnly) && session.role === "super_admin";
}

function assertPasswordChanged(session: AppSession): void {
  if (session.mustChangePassword) {
    throw new AuthzError(403, "password_change_required", "Password change required");
  }
}

async function loadSession(request?: Request): Promise<AppSession | null> {
  const { getSessionFromRequest } = await import("@/lib/session.server");
  return getSessionFromRequest(request);
}

/** Any authenticated session (cookie). */
export async function requireSession(request?: Request): Promise<AppSession> {
  const session = await loadSession(request);
  if (!session?.userId) {
    throw new AuthzError(401, "unauthenticated", "Unauthorized");
  }
  return session;
}

/** Authenticated non-anonymous user (same as requireSession today). */
export async function requireUser(request?: Request): Promise<AppSession> {
  return requireSession(request);
}

/** Staff role; does not require MFA by itself. */
export async function requireStaff(request?: Request): Promise<AppSession> {
  const session = await requireSession(request);
  assertNotSuspended(session);
  if (!isStaffRole(session.role)) {
    throw new AuthzError(403, "forbidden", "Forbidden");
  }
  return session;
}

/**
 * Admin/super_admin with MFA assurance on the current session (AAL2).
 * Use for mutations that previously required Supabase is_admin() + aal2.
 */
export async function requireAdminMfa(request?: Request): Promise<AppSession> {
  const session = await requireSession(request);
  assertNotSuspended(session);
  if (!isAdminRole(session.role)) {
    throw new AuthzError(403, "forbidden", "Forbidden");
  }
  if (!adminSessionAllowed(session)) {
    throw new AuthzError(403, "mfa_required", "MFA required");
  }
  assertPasswordChanged(session);
  return session;
}

/** Admin console roles: Super Admin, Admin, Editor, Opportunity Manager. */
export async function requireConsoleAccess(request?: Request): Promise<AppSession> {
  const session = await requireSession(request);
  assertNotSuspended(session);
  if (!isConsoleRole(session.role)) {
    throw new AuthzError(403, "forbidden", "Forbidden");
  }
  if (!adminSessionAllowed(session)) {
    throw new AuthzError(403, "mfa_required", "MFA required");
  }
  assertPasswordChanged(session);
  return session;
}

/** Opportunity and taxonomy operations. */
export async function requireOpportunityStaff(request?: Request): Promise<AppSession> {
  const session = await requireSession(request);
  assertNotSuspended(session);
  if (!isOpportunityStaff(session.role)) {
    throw new AuthzError(403, "forbidden", "Forbidden");
  }
  if (!adminSessionAllowed(session)) {
    throw new AuthzError(403, "mfa_required", "MFA required");
  }
  assertPasswordChanged(session);
  return session;
}

/**
 * Deny-by-default permission check using profiles.role + session MFA assurance.
 * Never trusts client-supplied role/userId/MFA flags.
 */
export async function requirePermission(
  action: Action,
  resource: Resource = "*",
  request?: Request,
): Promise<AppSession> {
  const session = await requireSession(request);
  assertNotSuspended(session);
  const actor = actorFromSession(session);
  if (!can(actor, action, resource)) {
    if (isStaffRole(session.role) && !adminSessionAllowed(session)) {
      throw new AuthzError(403, "mfa_required", "MFA required");
    }
    throw new AuthzError(403, "forbidden", "Forbidden");
  }
  if (isStaffRole(session.role)) {
    assertPasswordChanged(session);
  }
  return session;
}

/** Map AuthzError to JSON Response for API routes. */
export function authzResponse(err: unknown): Response | null {
  if (err instanceof AuthzError) {
    return Response.json({ error: err.message, code: err.code }, { status: err.status });
  }
  return null;
}

/** For createServerFn handlers — rethrow as Error with stable message. */
export function rethrowAuthz(err: unknown): never {
  if (err instanceof AuthzError) {
    throw new Error(err.message);
  }
  throw err;
}
