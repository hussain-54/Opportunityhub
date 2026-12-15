import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { isAdminRole } from "@/lib/roles";
import { getSessionFromRequest } from "@/lib/session";
import { auth } from "@/lib/auth";
import { getRequest } from "@tanstack/react-start/server";

/** After client sign-in, verify profile role for account vs admin consoles. */
export const assertAccountLoginAllowed = createServerFn({ method: "POST" }).handler(async () => {
  const session = await getSessionFromRequest();
  if (!session) return { ok: false as const, reason: "unauthenticated" };
  if (isAdminRole(session.role)) {
    const req = getRequest();
    if (req) await auth.api.signOut({ headers: req.headers });
    return { ok: false as const, reason: "staff_must_use_admin" };
  }
  return { ok: true as const, userId: session.userId };
});

export const assertAdminLoginAllowed = createServerFn({ method: "POST" }).handler(async () => {
  const session = await getSessionFromRequest();
  if (!session) return { ok: false as const, reason: "unauthenticated" };
  if (!isAdminRole(session.role)) {
    const req = getRequest();
    if (req) await auth.api.signOut({ headers: req.headers });
    return { ok: false as const, reason: "not_admin" };
  }
  return {
    ok: true as const,
    userId: session.userId,
    mustChangePassword: session.mustChangePassword,
    twoFactorEnabled: session.twoFactorEnabled,
  };
});

export const getProfileRole = createServerFn({ method: "GET" })
  .validator((data: { userId: string }) => data)
  .handler(async ({ data }) => {
    const sql = getSql();
    const rows = await sql`select role from profiles where id = ${data.userId} limit 1`;
    return { role: (rows[0] as { role?: string } | undefined)?.role ?? null };
  });
