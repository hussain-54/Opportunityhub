import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session.server", () => ({
  getSessionFromRequest: vi.fn(),
}));

import { getSessionFromRequest } from "@/lib/session.server";
import {
  AuthzError,
  aalFromSession,
  actorFromSession,
  requireAdminMfa,
  requirePermission,
  requireSession,
  requireStaff,
} from "@/lib/authorize";
import type { AppSession } from "@/lib/session";

const mockedGetSession = vi.mocked(getSessionFromRequest);

function session(partial: Partial<AppSession> & Pick<AppSession, "userId" | "role">): AppSession {
  return {
    email: partial.email ?? "u@example.com",
    name: partial.name ?? "User",
    twoFactorEnabled: partial.twoFactorEnabled ?? false,
    mfaVerified: partial.mfaVerified ?? false,
    previewPasswordOnly: partial.previewPasswordOnly ?? false,
    mustChangePassword: partial.mustChangePassword ?? false,
    sessionId: partial.sessionId ?? "sess-1",
    canPublishBlog: partial.canPublishBlog ?? false,
    suspended: partial.suspended ?? false,
    ...partial,
  };
}

describe("authorize (server)", () => {
  beforeEach(() => {
    mockedGetSession.mockReset();
  });

  it("rejects unauthenticated requireSession", async () => {
    mockedGetSession.mockResolvedValue(null);
    await expect(requireSession()).rejects.toMatchObject({ status: 401, code: "unauthenticated" });
  });

  it("rejects regular user from requireStaff", async () => {
    mockedGetSession.mockResolvedValue(session({ userId: "u1", role: "user" }));
    await expect(requireStaff()).rejects.toMatchObject({ status: 403, code: "forbidden" });
  });

  it("rejects admin without MFA assurance from requireAdminMfa", async () => {
    mockedGetSession.mockResolvedValue(
      session({
        userId: "a1",
        role: "admin",
        twoFactorEnabled: true,
        mfaVerified: false,
      }),
    );
    await expect(requireAdminMfa()).rejects.toMatchObject({ status: 403, code: "mfa_required" });
  });

  it("never treats twoFactorEnabled alone as MFA for requireAdminMfa", async () => {
    mockedGetSession.mockResolvedValue(
      session({
        userId: "a1",
        role: "super_admin",
        twoFactorEnabled: true,
        mfaVerified: false,
      }),
    );
    await expect(requireAdminMfa()).rejects.toBeInstanceOf(AuthzError);
  });

  it("allows MFA-verified admin", async () => {
    const s = session({
      userId: "a1",
      role: "admin",
      twoFactorEnabled: true,
      mfaVerified: true,
    });
    mockedGetSession.mockResolvedValue(s);
    await expect(requireAdminMfa()).resolves.toMatchObject({ userId: "a1", mfaVerified: true });
  });

  it("rejects user spoofing privilege via role on session object for users.assign_role", async () => {
    mockedGetSession.mockResolvedValue(session({ userId: "u1", role: "admin", mfaVerified: true }));
    await expect(requirePermission("users.assign_role")).rejects.toMatchObject({
      status: 403,
      code: "forbidden",
    });
  });

  it("allows super_admin + MFA for users.assign_role", async () => {
    mockedGetSession.mockResolvedValue(
      session({ userId: "s1", role: "super_admin", mfaVerified: true }),
    );
    await expect(requirePermission("users.assign_role")).resolves.toMatchObject({ userId: "s1" });
  });

  it("maps mfaVerified to aal2 only when assurance is true", () => {
    expect(aalFromSession(session({ userId: "a", role: "admin", mfaVerified: false }))).toBe(
      "aal1",
    );
    expect(aalFromSession(session({ userId: "a", role: "admin", mfaVerified: true }))).toBe("aal2");
    expect(
      actorFromSession(
        session({ userId: "a", role: "admin", twoFactorEnabled: true, mfaVerified: false }),
      ).aal,
    ).toBe("aal1");
  });

  it("requirePermission admin.access demands MFA for staff", async () => {
    mockedGetSession.mockResolvedValue(
      session({ userId: "e1", role: "editor", twoFactorEnabled: true, mfaVerified: false }),
    );
    await expect(requirePermission("admin.access")).rejects.toMatchObject({
      code: "mfa_required",
    });
  });

  it("allows Preview Super Admin password access without treating it as MFA", async () => {
    mockedGetSession.mockResolvedValue(
      session({
        userId: "s1",
        role: "super_admin",
        twoFactorEnabled: true,
        mfaVerified: false,
        previewPasswordOnly: true,
      }),
    );
    await expect(requireAdminMfa()).resolves.toMatchObject({
      userId: "s1",
      mfaVerified: false,
      previewPasswordOnly: true,
    });
    expect(
      aalFromSession(session({ userId: "s1", role: "super_admin", previewPasswordOnly: true })),
    ).toBe("aal1");
  });

  it("rejects MFA-verified admin who must change password", async () => {
    mockedGetSession.mockResolvedValue(
      session({
        userId: "a1",
        role: "admin",
        mfaVerified: true,
        mustChangePassword: true,
      }),
    );
    await expect(requireAdminMfa()).rejects.toMatchObject({
      status: 403,
      code: "password_change_required",
    });
  });

  it("still requires password change for Super Admin password-only access", async () => {
    mockedGetSession.mockResolvedValue(
      session({
        userId: "s1",
        role: "super_admin",
        mfaVerified: false,
        previewPasswordOnly: true,
        mustChangePassword: true,
      }),
    );
    await expect(requireAdminMfa()).rejects.toMatchObject({
      status: 403,
      code: "password_change_required",
    });
  });

  it("does not let Preview password policy authorize a non-super-admin", async () => {
    mockedGetSession.mockResolvedValue(
      session({
        userId: "a1",
        role: "admin",
        mfaVerified: false,
        previewPasswordOnly: true,
      }),
    );
    await expect(requireAdminMfa()).rejects.toMatchObject({ code: "mfa_required" });
  });
});
