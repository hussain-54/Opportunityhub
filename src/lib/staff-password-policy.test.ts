import { describe, expect, it } from "vitest";
import {
  isProductionPasswordOnlyPolicyEnabled,
  superAdminPasswordOnlyAccess,
} from "./staff-password-policy";

describe("production password-only policy", () => {
  it("stays off unless Vercel Production and the explicit flag are both set", () => {
    expect(isProductionPasswordOnlyPolicyEnabled({})).toBe(false);
    expect(
      isProductionPasswordOnlyPolicyEnabled({
        VERCEL_ENV: "preview",
        PRODUCTION_ADMIN_PASSWORD_ONLY: "true",
      }),
    ).toBe(false);
    expect(
      isProductionPasswordOnlyPolicyEnabled({
        VERCEL_ENV: "production",
        PRODUCTION_ADMIN_PASSWORD_ONLY: "false",
      }),
    ).toBe(false);
    expect(
      isProductionPasswordOnlyPolicyEnabled({
        VERCEL_ENV: "production",
        PRODUCTION_ADMIN_PASSWORD_ONLY: "true",
      }),
    ).toBe(true);
  });

  it("applies only to super_admin and never to other staff roles", () => {
    const env = { VERCEL_ENV: "production", PRODUCTION_ADMIN_PASSWORD_ONLY: "true" };
    expect(superAdminPasswordOnlyAccess({ role: "super_admin", env })).toBe(true);
    expect(superAdminPasswordOnlyAccess({ role: "admin", env })).toBe(false);
    expect(superAdminPasswordOnlyAccess({ role: "editor", env })).toBe(false);
    expect(superAdminPasswordOnlyAccess({ role: "blogger", env })).toBe(false);
    expect(
      superAdminPasswordOnlyAccess({
        role: "super_admin",
        env: { VERCEL_ENV: "production", PRODUCTION_ADMIN_PASSWORD_ONLY: "false" },
      }),
    ).toBe(false);
  });
});
