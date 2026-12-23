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

  it("keeps bloggers out of admin and opportunity publishing", () => {
    expect(can({ role: "blogger", aal: "aal2" }, "admin.access")).toBe(false);
    expect(can({ role: "blogger", aal: "aal2" }, "content.publish")).toBe(false);
    expect(can({ role: "blogger", aal: "aal2" }, "users.manage")).toBe(false);
    expect(can({ role: "blogger", aal: "aal2" }, "blog.edit")).toBe(true);
    expect(can({ role: "blogger", aal: "aal2" }, "blog.publish")).toBe(false);
    expect(can({ role: "blogger", aal: "aal2", canPublishBlog: true }, "blog.publish")).toBe(true);
  });

  it("allows Preview Super Admin password access without aal2", () => {
    expect(
      can({ role: "super_admin", aal: "aal1", previewPasswordOnly: true }, "content.publish"),
    ).toBe(true);
    expect(can({ role: "admin", aal: "aal1", previewPasswordOnly: true }, "admin.access")).toBe(
      false,
    );
    expect(can({ role: "editor", aal: "aal1", previewPasswordOnly: true }, "admin.access")).toBe(
      false,
    );
  });
});
