import { createServerFn } from "@tanstack/react-start";
import { isBloggerRole, isConsoleRole, isStaffRole } from "@/lib/roles";

/** After client sign-in, verify profile role for account vs admin consoles. */
export const assertAccountLoginAllowed = createServerFn({ method: "POST" }).handler(async () => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { auth } = await import("@/lib/auth");
  const { getSessionFromRequest } = await import("@/lib/session.server");

  const session = await getSessionFromRequest();
  if (!session) return { ok: false as const, reason: "unauthenticated" };
  if (isStaffRole(session.role)) {
    const req = getRequest();
    if (req) await auth.api.signOut({ headers: req.headers });
    return { ok: false as const, reason: "staff_must_use_admin" };
  }
  return { ok: true as const, userId: session.userId };
});

export const assertAdminLoginAllowed = createServerFn({ method: "POST" }).handler(async () => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { auth } = await import("@/lib/auth");
  const { getSessionFromRequest } = await import("@/lib/session.server");

  const session = await getSessionFromRequest();
  if (!session) return { ok: false as const, reason: "unauthenticated" };
  if (!isConsoleRole(session.role) || session.suspended) {
    const req = getRequest();
    if (req) await auth.api.signOut({ headers: req.headers });
    return { ok: false as const, reason: "not_admin" };
  }
  return {
    ok: true as const,
    userId: session.userId,
    mustChangePassword: session.mustChangePassword,
    twoFactorEnabled: session.twoFactorEnabled,
    mfaVerified: session.mfaVerified,
    previewPasswordOnly: session.previewPasswordOnly,
  };
});

export const assertBloggerLoginAllowed = createServerFn({ method: "POST" }).handler(async () => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { auth } = await import("@/lib/auth");
  const { getSessionFromRequest } = await import("@/lib/session.server");

  const session = await getSessionFromRequest();
  if (!session) return { ok: false as const, reason: "unauthenticated" };
  if (!isBloggerRole(session.role) || session.suspended) {
    const req = getRequest();
    if (req) await auth.api.signOut({ headers: req.headers });
    return { ok: false as const, reason: "not_blogger" };
  }
  return {
    ok: true as const,
    userId: session.userId,
    mustChangePassword: session.mustChangePassword,
    twoFactorEnabled: session.twoFactorEnabled,
    mfaVerified: session.mfaVerified,
  };
});

/** Own role only, unless caller is MFA-verified admin (then any id). */
export const getProfileRole = createServerFn({ method: "GET" })
  .validator((data: { userId: string }) => data)
  .handler(async ({ data }) => {
    const { requireAdminMfa, requireSession } = await import("@/lib/authorize");
    const { getSql } = await import("@/lib/db");

    const session = await requireSession();
    const targetId = String(data.userId || "");
    if (targetId !== session.userId) {
      await requireAdminMfa();
    }
    const sql = getSql();
    const rows = await sql`select role from profiles where id = ${targetId} limit 1`;
    return { role: (rows[0] as { role?: string } | undefined)?.role ?? null };
  });
