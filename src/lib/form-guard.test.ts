import { describe, expect, it } from "vitest";
import { isHoneypotFilled } from "./form-guard";

describe("form-guard", () => {
  it("detects filled honeypot", () => {
    expect(isHoneypotFilled("bot")).toBe(true);
    expect(isHoneypotFilled("")).toBe(false);
    expect(isHoneypotFilled(null)).toBe(false);
  });
});
