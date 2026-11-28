import { describe, expect, it } from "vitest";
import { isAdminRole, isStaffRole, normalizeRole } from "./roles";

describe("roles", () => {
  it("treats admin and super_admin as admin", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("super_admin")).toBe(true);
    expect(isAdminRole("editor")).toBe(false);
    expect(isAdminRole("user")).toBe(false);
    expect(isAdminRole(null)).toBe(false);
  });

  it("treats staff roles correctly", () => {
    expect(isStaffRole("editor")).toBe(true);
    expect(isStaffRole("author")).toBe(true);
    expect(isStaffRole("user")).toBe(false);
  });

  it("normalizes unknown roles to user", () => {
    expect(normalizeRole("admin")).toBe("admin");
    expect(normalizeRole("nope")).toBe("user");
    expect(normalizeRole(undefined)).toBe("user");
  });
});
