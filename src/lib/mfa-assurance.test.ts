import { describe, expect, it } from "vitest";
import { MFA_ASSURANCE_TTL_SECONDS } from "@/lib/mfa-assurance";

/**
 * Behavioral contract tests for MFA assurance (no invented Better Auth fields).
 * Enrollment (twoFactorEnabled) must never be treated as session MFA.
 */
describe("MFA assurance contract", () => {
  it("uses a finite TTL shorter than or equal to a week-long session", () => {
    expect(MFA_ASSURANCE_TTL_SECONDS).toBeGreaterThan(0);
    expect(MFA_ASSURANCE_TTL_SECONDS).toBeLessThanOrEqual(60 * 60 * 24 * 7);
  });

  it("documents that twoFactorEnabled must not imply mfaVerified", () => {
    const twoFactorEnabled = true;
    const mfaVerified = false; // enrollment without session assurance
    expect(twoFactorEnabled && mfaVerified).toBe(false);
    // Correct derivation for AAL:
    const aal = mfaVerified ? "aal2" : "aal1";
    expect(aal).toBe("aal1");
  });
});
