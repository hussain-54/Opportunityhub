import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("auth email templates", () => {
  it("keeps verification and recovery separate from TOTP", () => {
    const src = readFileSync(new URL("./auth-email.ts", import.meta.url), "utf8");
    expect(src).toContain("does not replace authenticator MFA");
    expect(src).toContain("admin access still requires your authenticator code");
    expect(src).not.toMatch(/totp secret|backupCodes/i);
  });
});
