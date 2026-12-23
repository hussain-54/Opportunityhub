import { createServerFn } from "@tanstack/react-start";
import type { UserRole } from "@/lib/roles";

export type AppSession = {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  /** Better Auth enrollment flag — NOT proof of current-session MFA. */
  twoFactorEnabled: boolean;
  /**
   * AAL2-equivalent: server-only row in session_mfa_assurance for this session.id.
   * Never derived from twoFactorEnabled. Clients cannot set this.
   */
  mfaVerified: boolean;
  /**
   * Super Admin password-only access for the current environment policy.
   * Not MFA assurance. Server-computed from role + explicit Preview/Production flags.
   */
  previewPasswordOnly: boolean;
  mustChangePassword: boolean;
  /** Better Auth session primary key (for assurance binding). */
  sessionId: string;
  canPublishBlog: boolean;
  suspended: boolean;
};

/**
 * Client-callable session fetch. Handler body stays on the server; do not
 * re-export getSessionFromRequest from this module (import session.server).
 */
export const fetchAppSession = createServerFn({ method: "GET" }).handler(async () => {
  const { getSessionFromRequest } = await import("@/lib/session.server");
  return getSessionFromRequest();
});
