import { describe, expect, it } from "vitest";
import { aalFromAccessToken } from "./require-admin-request";
import { can } from "./permissions";

function fakeJwt(payload: Record<string, unknown>) {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.sig`;
}

describe("aalFromAccessToken", () => {
  it("detects aal2 claim", () => {
    expect(aalFromAccessToken(fakeJwt({ aal: "aal2" }))).toBe("aal2");
  });

  it("detects mfa amr entry", () => {
    expect(aalFromAccessToken(fakeJwt({ amr: ["pwd", "mfa"] }))).toBe("aal2");
  });

  it("defaults to aal1", () => {
    expect(aalFromAccessToken(fakeJwt({ aal: "aal1", amr: ["pwd"] }))).toBe("aal1");
    expect(aalFromAccessToken("not-a-jwt")).toBe("aal1");
  });
});

describe("admin authorization matrix", () => {
  it("denies anonymous and non-admin roles", () => {
    expect(can(null, "admin.access")).toBe(false);
    expect(can({ role: "user", aal: "aal2" }, "admin.access")).toBe(false);
    expect(can({ role: "editor", aal: "aal2" }, "users.assign_role")).toBe(false);
  });

  it("requires MFA for privileged admin actions", () => {
    expect(can({ role: "admin", aal: "aal1" }, "settings.write")).toBe(false);
    expect(can({ role: "admin", aal: "aal2" }, "settings.write")).toBe(true);
  });
});
