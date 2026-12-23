import { createServerFn } from "@tanstack/react-start";
import { isStaffRole } from "@/lib/roles";

function getSetCookieList(headers: Headers | undefined): string[] {
  if (!headers) return [];
  if (typeof headers.getSetCookie === "function") return headers.getSetCookie();
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

/** Apply Better Auth Set-Cookie values onto a Cookie request header. */
function mergeRequestCookies(requestHeaders: Headers, setCookies: string[]): Headers {
  const merged = new Headers(requestHeaders);
  const jar = new Map<string, string>();
  for (const part of (requestHeaders.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i <= 0) continue;
    jar.set(part.slice(0, i).trim(), part.slice(i + 1).trim());
  }
  for (const raw of setCookies) {
    const [nv, ...attrs] = raw.split(";");
    const i = nv.indexOf("=");
    if (i <= 0) continue;
    const name = nv.slice(0, i).trim();
    const value = nv.slice(i + 1).trim();
    const attrStr = attrs.join(";").toLowerCase();
    const expired = /(?:^|;)\s*max-age\s*=\s*0\b/.test(`;${attrStr}`) || value === "";
    if (expired) jar.delete(name);
    else jar.set(name, value);
  }
  merged.set(
    "cookie",
    [...jar.entries()]
      .map(([k, v]) => `${k}=${v}`)
      .join("; "),
  );
  return merged;
}

/**
 * Verify TOTP via Better Auth, then grant session-scoped MFA assurance.
 * trustDevice is always false — trusted devices must not skip AAL2 for admin ops.
 *
 * Mid sign-in, Better Auth issues a new session cookie. Server-side `auth.api`
 * calls do not automatically forward Set-Cookie, so we copy those headers onto
 * the Start response and onto the follow-up getSession request.
 */
export const verifyTotpAndGrantMfa = createServerFn({ method: "POST" })
  .validator((data: { code: string }) => data)
  .handler(async ({ data }) => {
    const code = String(data.code || "").trim();
    if (!/^\d{6}$/.test(code)) {
      return { ok: false as const, error: "Enter the 6-digit authenticator code." };
    }

    const { getRequest, appendResponseHeader } = await import("@tanstack/react-start/server");
    const { APIError } = await import("better-auth/api");
    const { auth } = await import("@/lib/auth");
    const { grantSessionMfaAssurance } = await import("@/lib/mfa-assurance");
    const { getSessionFromRequest } = await import("@/lib/session.server");

    const req = getRequest();
    if (!req) {
      return { ok: false as const, error: "No request context." };
    }

    // Staff may be mid sign-in (2FA cookie, no full session yet) OR enrolled with session.
    const before = await getSessionFromRequest(req);

    let setCookies: string[] = [];
    try {
      const verified = (await auth.api.verifyTOTP({
        body: { code, trustDevice: false },
        headers: req.headers,
        returnHeaders: true,
      })) as { headers?: Headers; response?: unknown };
      setCookies = getSetCookieList(verified.headers);
    } catch (err) {
      if (err instanceof APIError) {
        return { ok: false as const, error: "Invalid authenticator code." };
      }
      return { ok: false as const, error: "MFA verification failed." };
    }

    for (const cookie of setCookies) {
      appendResponseHeader("set-cookie", cookie);
    }

    const sessionHeaders = mergeRequestCookies(req.headers, setCookies);
    const afterReq = new Request(req.url, { headers: sessionHeaders });
    const after = await auth.api.getSession({
      headers: sessionHeaders,
      query: { disableCookieCache: true },
    });
    if (!after?.session?.id || !after.user?.id) {
      return { ok: false as const, error: "Session missing after MFA verification." };
    }

    // If we already had a profile session, ensure same user; otherwise accept new post-2FA session.
    if (before && before.userId !== after.user.id) {
      return { ok: false as const, error: "Session user mismatch." };
    }

    const expiresAt = after.session.expiresAt
      ? new Date(
          Math.min(
            new Date(after.session.expiresAt).getTime(),
            Date.now() + 12 * 60 * 60 * 1000,
          ),
        )
      : undefined;

    await grantSessionMfaAssurance({
      sessionId: after.session.id,
      userId: after.user.id,
      method: "totp",
      expiresAt,
    });

    const app = await getSessionFromRequest(afterReq);
    return {
      ok: true as const,
      mfaVerified: Boolean(app?.mfaVerified),
      twoFactorEnabled: Boolean(
        (after.user as { twoFactorEnabled?: boolean }).twoFactorEnabled,
      ),
    };
  });

/** Enrollment start still uses Better Auth client; only admins may enable. */
export const assertAdminCanEnrollMfa = createServerFn({ method: "POST" }).handler(async () => {
  const { AuthzError, requireSession } = await import("@/lib/authorize");
  try {
    const session = await requireSession();
    if (!isStaffRole(session.role) || session.suspended) {
      throw new AuthzError(403, "forbidden");
    }
    return { ok: true as const };
  } catch (err) {
    if (err instanceof AuthzError) {
      return { ok: false as const, error: err.message };
    }
    throw err;
  }
});
