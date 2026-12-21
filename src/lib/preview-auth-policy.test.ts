import { describe, expect, it } from "vitest";
import {
  isPreviewPasswordOnlyPolicyEnabled,
  previewPasswordOnlyAccess,
} from "./preview-auth-policy";

describe("preview password-only policy", () => {
  it("stays off unless Vercel Preview and the explicit flag are both set", () => {
    expect(isPreviewPasswordOnlyPolicyEnabled({})).toBe(false);
    expect(
      isPreviewPasswordOnlyPolicyEnabled({
        VERCEL_ENV: "production",
        PREVIEW_ADMIN_PASSWORD_ONLY: "true",
      }),
    ).toBe(false);
    expect(
      isPreviewPasswordOnlyPolicyEnabled({
        VERCEL_ENV: "preview",
        PREVIEW_ADMIN_PASSWORD_ONLY: "false",
      }),
    ).toBe(false);
    expect(
      isPreviewPasswordOnlyPolicyEnabled({
        VERCEL_ENV: "preview",
        PREVIEW_ADMIN_PASSWORD_ONLY: "true",
      }),
    ).toBe(true);
  });

  it("applies only to super_admin and never implies MFA", () => {
    const env = { VERCEL_ENV: "preview", PREVIEW_ADMIN_PASSWORD_ONLY: "true" };
    expect(previewPasswordOnlyAccess({ role: "super_admin", env })).toBe(true);
    expect(previewPasswordOnlyAccess({ role: "admin", env })).toBe(false);
    expect(previewPasswordOnlyAccess({ role: "editor", env })).toBe(false);
    expect(
      previewPasswordOnlyAccess({
        role: "super_admin",
        env: { VERCEL_ENV: "production", PREVIEW_ADMIN_PASSWORD_ONLY: "true" },
      }),
    ).toBe(false);
  });
});
