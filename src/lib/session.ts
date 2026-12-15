import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { auth } from "@/lib/auth";
import { getSql } from "@/lib/db";
import { normalizeRole, type UserRole } from "@/lib/roles";

export type AppSession = {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  twoFactorEnabled: boolean;
  /** AAL2-equivalent: Better Auth two-factor verified for this session. */
  mfaVerified: boolean;
  mustChangePassword: boolean;
};

export async function getSessionFromRequest(request?: Request): Promise<AppSession | null> {
  const req = request ?? getRequest();
  if (!req) return null;
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) return null;

  const sql = getSql();
  const rows = await sql`
    select role, must_change_password
    from profiles
    where id = ${session.user.id}
    limit 1
  `;
  const profile = rows[0] as { role?: string; must_change_password?: boolean } | undefined;
  const role = normalizeRole(profile?.role ?? "user");

  // Full session after Better Auth TOTP challenge implies AAL2 when 2FA is enabled.
  const twoFactorEnabled = Boolean(
    (session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled,
  );

  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role,
    twoFactorEnabled,
    mfaVerified: twoFactorEnabled,
    mustChangePassword: Boolean(profile?.must_change_password),
  };
}

export const fetchAppSession = createServerFn({ method: "GET" }).handler(async () => {
  return getSessionFromRequest();
});
