import { describe, expect, it } from "vitest";
import { can } from "./permissions";

import { aalFromSession } from "@/lib/authorize";
import type { AppSession } from "@/lib/session";

function aalFromMfaVerified(mfaVerified: boolean): "aal1" | "aal2" {
  return aalFromSession({
    userId: "t",
    email: "t@example.com",
    name: "t",
    role: "admin",
    twoFactorEnabled: true,
    mfaVerified,
    previewPasswordOnly: false,
    mustChangePassword: false,
    sessionId: "s",
    canPublishBlog: false,
    suspended: false,
  } satisfies AppSession);
}

describe("admin authorization matrix", () => {
  it("denies anonymous and non-admin roles", () => {
    expect(can(null, "admin.access")).toBe(false);
    expect(can({ role: "user", aal: "aal2" }, "admin.access")).toBe(false);
    expect(can({ role: "editor", aal: "aal2" }, "users.assign_role")).toBe(false);
  });

  it("requires MFA for privileged admin actions", () => {
    expect(can({ role: "admin", aal: "aal1" }, "settings.write")).toBe(false);
    expect(can({ role: "admin", aal: "aal2" }, "settings.write")).toBe(true);
  });

  it("maps session.mfaVerified to aal for can()", () => {
    expect(aalFromMfaVerified(true)).toBe("aal2");
    expect(aalFromMfaVerified(false)).toBe("aal1");
    expect(can({ role: "admin", aal: aalFromMfaVerified(true) }, "admin.access")).toBe(true);
    expect(can({ role: "admin", aal: aalFromMfaVerified(false) }, "admin.access")).toBe(false);
  });
});
