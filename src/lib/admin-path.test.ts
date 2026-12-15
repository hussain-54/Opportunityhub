import { afterEach, describe, expect, it } from "vitest";
import {
  AdminBasePathSchema,
  isProbeAdminPath,
  isPublicAdminRequest,
  rewriteInternalToPublic,
  rewritePublicToInternal,
  rewriteSecretToInternal,
  rewriteSecretToPublic,
  tryGetAdminBasePath,
  validateAdminBasePath,
  PUBLIC_ADMIN_PREFIX,
} from "./admin-path";
import { publicAdminHref } from "./admin-href";

describe("AdminBasePathSchema (legacy optional)", () => {
  it("accepts long random lowercase alnum", () => {
    expect(validateAdminBasePath("fbconsole7k2q9x4m1d")).toBe("fbconsole7k2q9x4m1d");
  });

  it("rejects reserved words including admin", () => {
    expect(() => validateAdminBasePath("admin")).toThrow();
    expect(() => validateAdminBasePath("wp-admin")).toThrow();
    expect(AdminBasePathSchema.safeParse("dashboard").success).toBe(false);
  });

  it("rejects short or uppercase", () => {
    expect(AdminBasePathSchema.safeParse("short").success).toBe(false);
    expect(AdminBasePathSchema.safeParse("HasCapitals12").success).toBe(false);
  });
});

describe("conventional /admin rewrites", () => {
  it("maps public to internal", () => {
    expect(rewritePublicToInternal("/admin")).toBe("/internal-admin");
    expect(rewritePublicToInternal("/admin/login")).toBe("/internal-admin/login");
    expect(rewritePublicToInternal("/admin/users")).toBe("/internal-admin/users");
  });

  it("maps internal to public", () => {
    expect(rewriteInternalToPublic("/internal-admin")).toBe("/admin");
    expect(rewriteInternalToPublic("/internal-admin/login")).toBe("/admin/login");
  });

  it("detects public admin requests", () => {
    expect(isPublicAdminRequest("/admin")).toBe(true);
    expect(isPublicAdminRequest("/admin/login")).toBe(true);
    expect(isPublicAdminRequest("/opportunities")).toBe(false);
  });
});

describe("path rewrite helpers (legacy secret)", () => {
  const base = "fbconsole7k2q9x4m1d";

  it("rewrites secret to internal", () => {
    expect(rewriteSecretToInternal(`/${base}`, base)).toBe("/internal-admin");
    expect(rewriteSecretToInternal(`/${base}/login`, base)).toBe("/internal-admin/login");
  });

  it("rewrites secret bookmarks to public /admin", () => {
    expect(rewriteSecretToPublic(`/${base}/login`, base)).toBe("/admin/login");
  });

  it("detects probe paths but not /admin", () => {
    expect(isProbeAdminPath("/admin")).toBe(false);
    expect(isProbeAdminPath("/admin/login")).toBe(false);
    expect(isProbeAdminPath("/admin/users")).toBe(false);
    expect(isProbeAdminPath("/internal-admin")).toBe(true);
    expect(isProbeAdminPath("/internal-admin/login")).toBe(true);
    expect(isProbeAdminPath("/wp-admin")).toBe(true);
    expect(isProbeAdminPath("/opportunities")).toBe(false);
  });
});

describe("publicAdminHref", () => {
  it("builds /admin URLs and ignores legacy bases", () => {
    expect(publicAdminHref()).toBe(PUBLIC_ADMIN_PREFIX);
    expect(publicAdminHref("login")).toBe("/admin/login");
    expect(publicAdminHref("admin", "login")).toBe("/admin/login");
    expect(publicAdminHref("fbconsole7k2q9x4m1d", "mfa")).toBe("/admin/mfa");
    expect(publicAdminHref("admin")).toBe("/admin");
  });
});

describe("tryGetAdminBasePath", () => {
  const prev = process.env.ADMIN_BASE_PATH;

  afterEach(() => {
    if (prev === undefined) delete process.env.ADMIN_BASE_PATH;
    else process.env.ADMIN_BASE_PATH = prev;
  });

  it("returns null when unset or invalid (no throw)", () => {
    delete process.env.ADMIN_BASE_PATH;
    expect(tryGetAdminBasePath()).toBeNull();
    process.env.ADMIN_BASE_PATH = "admin";
    expect(tryGetAdminBasePath()).toBeNull();
  });

  it("returns validated path when set", () => {
    process.env.ADMIN_BASE_PATH = "fbconsole7k2q9x4m1d";
    expect(tryGetAdminBasePath()).toBe("fbconsole7k2q9x4m1d");
  });
});
