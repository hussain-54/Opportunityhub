import { describe, expect, it } from "vitest";
import { mustChangePasswordFromUser } from "./must-change-password";

describe("mustChangePasswordFromUser", () => {
  it("is true only for explicit app_metadata flag", () => {
    expect(mustChangePasswordFromUser(null)).toBe(false);
    expect(mustChangePasswordFromUser({ app_metadata: {} })).toBe(false);
    expect(mustChangePasswordFromUser({ app_metadata: { must_change_password: false } })).toBe(
      false,
    );
    expect(mustChangePasswordFromUser({ app_metadata: { must_change_password: "true" } })).toBe(
      false,
    );
    expect(mustChangePasswordFromUser({ app_metadata: { must_change_password: true } })).toBe(
      true,
    );
  });
});
