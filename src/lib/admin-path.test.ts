import { describe, expect, it } from "vitest";
import {
  AdminBasePathSchema,
  isProbeAdminPath,
  rewriteInternalToSecret,
  rewriteSecretToInternal,
  validateAdminBasePath,
} from "./admin-path";

describe("AdminBasePathSchema", () => {
  it("accepts long random lowercase alnum", () => {
    expect(validateAdminBasePath("fbconsole7k2q9x4m1d")).toBe("fbconsole7k2q9x4m1d");
  });

  it("rejects reserved words", () => {
    expect(() => validateAdminBasePath("admin")).toThrow();
    expect(() => validateAdminBasePath("wp-admin")).toThrow();
    expect(AdminBasePathSchema.safeParse("dashboard").success).toBe(false);
  });

  it("rejects short or uppercase", () => {
    expect(AdminBasePathSchema.safeParse("short").success).toBe(false);
    expect(AdminBasePathSchema.safeParse("HasCapitals12").success).toBe(false);
  });
});

describe("path rewrite helpers", () => {
  const base = "fbconsole7k2q9x4m1d";

  it("rewrites secret to internal", () => {
    expect(rewriteSecretToInternal(`/${base}`, base)).toBe("/internal-admin");
    expect(rewriteSecretToInternal(`/${base}/login`, base)).toBe("/internal-admin/login");
  });

  it("rewrites internal to secret", () => {
    expect(rewriteInternalToSecret("/internal-admin", base)).toBe(`/${base}`);
    expect(rewriteInternalToSecret("/internal-admin/users", base)).toBe(`/${base}/users`);
  });

  it("detects probe paths", () => {
    expect(isProbeAdminPath("/admin")).toBe(true);
    expect(isProbeAdminPath("/admin/users")).toBe(true);
    expect(isProbeAdminPath("/internal-admin")).toBe(true);
    expect(isProbeAdminPath("/wp-admin")).toBe(true);
    expect(isProbeAdminPath("/opportunities")).toBe(false);
  });
});
