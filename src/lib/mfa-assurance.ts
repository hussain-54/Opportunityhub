import { getSql } from "@/lib/db";

/** Default step-up lifetime (shorter than full session). */
export const MFA_ASSURANCE_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export type MfaMethod = "totp" | "backup_code";

/**
 * Grant MFA assurance for a Better Auth session row.
 * Only callable from trusted server code after a successful TOTP/backup verify.
 * Clients cannot set this flag.
 */
export async function grantSessionMfaAssurance(input: {
  sessionId: string;
  userId: string;
  method: MfaMethod;
  /** Absolute expiry; defaults to now + MFA_ASSURANCE_TTL_SECONDS */
  expiresAt?: Date;
}): Promise<void> {
  const expiresAt =
    input.expiresAt ?? new Date(Date.now() + MFA_ASSURANCE_TTL_SECONDS * 1000);
  const sql = getSql();
  await sql`
    insert into session_mfa_assurance (session_id, user_id, method, verified_at, expires_at)
    values (
      ${input.sessionId},
      ${input.userId},
      ${input.method},
      now(),
      ${expiresAt.toISOString()}
    )
    on conflict (session_id) do update set
      user_id = excluded.user_id,
      method = excluded.method,
      verified_at = excluded.verified_at,
      expires_at = excluded.expires_at
  `;
}

/** True only when a non-expired assurance row exists for this session. */
export async function hasSessionMfaAssurance(
  sessionId: string,
  userId: string,
): Promise<boolean> {
  try {
    const sql = getSql();
    const rows = await sql`
      select 1
      from session_mfa_assurance
      where session_id = ${sessionId}
        and user_id = ${userId}
        and expires_at > now()
      limit 1
    `;
    return rows.length > 0;
  } catch {
    // Table missing or DB error → fail closed (not verified).
    return false;
  }
}

export async function revokeSessionMfaAssurance(sessionId: string): Promise<void> {
  try {
    const sql = getSql();
    await sql`delete from session_mfa_assurance where session_id = ${sessionId}`;
  } catch {
    /* ignore */
  }
}

export async function revokeUserMfaAssurance(userId: string): Promise<void> {
  try {
    const sql = getSql();
    await sql`delete from session_mfa_assurance where user_id = ${userId}`;
  } catch {
    /* ignore */
  }
}
