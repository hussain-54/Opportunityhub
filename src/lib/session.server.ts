import { getRequest } from "@tanstack/react-start/server";
import { auth } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { hasSessionMfaAssurance } from "@/lib/mfa-assurance";
import { superAdminPasswordOnlyAccess } from "@/lib/staff-password-policy";
import { normalizeRole } from "@/lib/roles";
import type { AppSession } from "@/lib/session";

/** Server-only session resolution. Do not import from client modules. */
export async function getSessionFromRequest(request?: Request): Promise<AppSession | null> {
  const req = request ?? getRequest();
  if (!req) return null;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id || !session.session?.id) return null;

  const sql = getSql();
  let profile:
    | {
        role?: string;
        must_change_password?: boolean;
        can_publish_blog?: boolean;
        suspended?: boolean;
      }
    | undefined;
  try {
    const rows = await sql`
      select role, must_change_password, can_publish_blog, suspended
      from profiles
      where id = ${session.user.id}
      limit 1
    `;
    profile = rows[0] as typeof profile;
  } catch {
    const rows = await sql`
      select role, must_change_password
      from profiles
      where id = ${session.user.id}
      limit 1
    `;
    profile = rows[0] as typeof profile;
  }
  const role = normalizeRole(profile?.role ?? "user");

  const twoFactorEnabled = Boolean(
    (session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled,
  );

  // Authoritative MFA: DB assurance for this session only — never enrollment.
  const mfaVerified = await hasSessionMfaAssurance(session.session.id, session.user.id);
  const previewPasswordOnly = superAdminPasswordOnlyAccess({ role });

  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role,
    twoFactorEnabled,
    mfaVerified,
    previewPasswordOnly,
    mustChangePassword: Boolean(profile?.must_change_password),
    sessionId: session.session.id,
    canPublishBlog: Boolean(profile?.can_publish_blog),
    suspended: Boolean(profile?.suspended),
  };
}
