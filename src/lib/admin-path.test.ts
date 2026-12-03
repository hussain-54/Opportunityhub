import { afterEach, describe, expect, it } from "vitest";
import {
  AdminBasePathSchema,
  ADMIN_BASE_META_NAME,
  isProbeAdminPath,
  readAdminBaseFromDocument,
  rewriteInternalToSecret,
  rewriteSecretToInternal,
  tryGetAdminBasePath,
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

describe("readAdminBaseFromDocument", () => {
  it("reads validated meta content", () => {
    const base = "fbconsole7k2q9x4m1d";
    const doc = {
      querySelector: (sel: string) =>
        sel === `meta[name="${ADMIN_BASE_META_NAME}"]`
          ? { getAttribute: () => base }
          : null,
    };
    expect(readAdminBaseFromDocument(doc)).toBe(base);
  });

  it("rejects missing or invalid meta", () => {
    expect(readAdminBaseFromDocument({ querySelector: () => null })).toBeNull();
    const doc = {
      querySelector: () => ({ getAttribute: () => "admin" }),
    };
    expect(readAdminBaseFromDocument(doc)).toBeNull();
  });
});
