import { describe, expect, it } from "vitest";
import { canAssignRole, isAdminRole, isStaffRole, isSuperAdminRole, normalizeRole } from "./roles";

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
    expect(isStaffRole("blogger")).toBe(true);
    expect(isStaffRole("user")).toBe(false);
  });

  it("normalizes unknown roles to user", () => {
    expect(normalizeRole("admin")).toBe("admin");
    expect(normalizeRole("nope")).toBe("user");
    expect(normalizeRole(undefined)).toBe("user");
  });

  it("restricts super_admin assignment", () => {
    expect(isSuperAdminRole("super_admin")).toBe(true);
    expect(canAssignRole("admin", "editor")).toBe(true);
    expect(canAssignRole("admin", "super_admin")).toBe(false);
    expect(canAssignRole("super_admin", "super_admin")).toBe(true);
    expect(canAssignRole("editor", "admin")).toBe(false);
  });
});
