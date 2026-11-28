import { describe, expect, it } from "vitest";
import { can } from "./permissions";

describe("can()", () => {
  it("denies by default", () => {
    expect(can(null, "admin.access")).toBe(false);
    expect(can({ role: "user", aal: "aal2" }, "admin.access")).toBe(false);
  });

  it("requires aal2 for admin access", () => {
    expect(can({ role: "admin", aal: "aal1" }, "admin.access")).toBe(false);
    expect(can({ role: "admin", aal: "aal2" }, "admin.access")).toBe(true);
    expect(can({ role: "super_admin", aal: "aal2" }, "admin.access")).toBe(true);
  });

  it("only super_admin assigns roles", () => {
    expect(can({ role: "admin", aal: "aal2" }, "users.assign_role")).toBe(false);
    expect(can({ role: "super_admin", aal: "aal2" }, "users.assign_role")).toBe(true);
  });
});
