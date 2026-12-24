import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { fetchAppSession, type AppSession } from "@/lib/session";
import { isAdminRole, isConsoleRole, isStaffRole, type UserRole } from "@/lib/roles";

export type { UserRole };

export function useAuth() {
  const [session, setSession] = useState<AppSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchAppSession();
        if (!cancelled) setSession(data);
      } catch {
        if (!cancelled) setSession(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const role = session?.role ?? null;
  // AAL2 only when server session has MFA assurance — never from enrollment alone.
  const aal = session ? (session.mfaVerified ? "aal2" : "aal1") : null;
  const previewPasswordOnly = Boolean(session?.previewPasswordOnly);
  const adminAccessReady = Boolean(session?.mfaVerified || previewPasswordOnly);

  return {
    session: session
      ? {
          user: {
            id: session.userId,
            email: session.email,
            app_metadata: { must_change_password: session.mustChangePassword },
          },
        }
      : null,
    user: session
      ? {
          id: session.userId,
          email: session.email,
          app_metadata: { must_change_password: session.mustChangePassword },
        }
      : null,
    email: session?.email ?? null,
    role,
    aal: aal as "aal1" | "aal2" | null,
    loading,
    isAdmin: isAdminRole(role),
    isConsole: isConsoleRole(role),
    isStaff: isStaffRole(role),
    twoFactorEnabled: Boolean(session?.twoFactorEnabled),
    mfaVerified: Boolean(session?.mfaVerified),
    previewPasswordOnly,
    adminAccessReady,
    mustChangePassword: Boolean(session?.mustChangePassword),
    canPublishBlog: Boolean(session?.canPublishBlog),
    suspended: Boolean(session?.suspended),
    signOut: async () => {
      await authClient.signOut();
      setSession(null);
    },
    refresh: async () => {
      const data = await fetchAppSession();
      setSession(data);
      return data;
    },
  };
}
