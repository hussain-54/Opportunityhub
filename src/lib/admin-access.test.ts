import { describe, expect, it } from "vitest";
import { can } from "./permissions";
import { isAdminRole, isSuperAdminRole } from "./roles";
import { publicAdminHref } from "./admin-href";

describe("admin access matrix (conventional /admin)", () => {
  it("blocks unauthenticated admin.access", () => {
    expect(can(null, "admin.access")).toBe(false);
    expect(can({ role: "user", aal: "aal2" }, "admin.access")).toBe(false);
  });

  it("requires aal2 for admin dashboard permission", () => {
    expect(can({ role: "admin", aal: "aal1" }, "admin.access")).toBe(false);
    expect(can({ role: "admin", aal: "aal2" }, "admin.access")).toBe(true);
    expect(can({ role: "super_admin", aal: "aal2" }, "admin.access")).toBe(true);
  });

  it("reserves role assignment for super_admin + aal2", () => {
    expect(can({ role: "admin", aal: "aal2" }, "users.assign_role")).toBe(false);
    expect(can({ role: "super_admin", aal: "aal2" }, "users.assign_role")).toBe(true);
    expect(isSuperAdminRole("super_admin")).toBe(true);
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("user")).toBe(false);
  });

  it("login href is conventional", () => {
    expect(publicAdminHref("login")).toBe("/admin/login");
  });
});
