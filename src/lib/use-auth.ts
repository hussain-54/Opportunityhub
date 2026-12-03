import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isAdminRole, isStaffRole, normalizeRole, type UserRole } from "@/lib/roles";
import { mustChangePasswordFromUser } from "@/lib/must-change-password";

export type { UserRole };

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [aal, setAal] = useState<"aal1" | "aal2" | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("[auth] Failed to load profile:", error.message);
      setRole("user");
      return;
    }

    setRole(normalizeRole(data?.role));
  }

  async function loadAal() {
    try {
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (error || !data) {
        setAal("aal1");
        return;
      }
      setAal(data.currentLevel === "aal2" ? "aal2" : "aal1");
    } catch {
      setAal("aal1");
    }
  }

  useEffect(() => {
    let mounted = true;

    async function init() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;

      const currentSession = data.session ?? null;
      setSession(currentSession);

      if (currentSession?.user?.id) {
        await Promise.all([loadProfile(currentSession.user.id), loadAal()]);
      } else {
        setRole(null);
        setAal(null);
      }

      if (mounted) setLoading(false);
    }

    init();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      if (nextSession?.user?.id) {
        void loadProfile(nextSession.user.id);
        void loadAal();
      } else {
        setRole(null);
        setAal(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const email = session?.user?.email ?? null;
  const user = session?.user ?? null;

  return {
    session,
    user,
    email,
    role,
    aal,
    loading,
    isAdmin: isAdminRole(role),
    isStaff: isStaffRole(role),
    mustChangePassword: mustChangePasswordFromUser(user),
    signOut: () => supabase.auth.signOut(),
  };
}
