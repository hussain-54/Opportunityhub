import { describe, expect, it } from "vitest";
import { safeNextPath } from "./open-redirect";

describe("safeNextPath", () => {
  it("allows relative app paths", () => {
    expect(safeNextPath("/saved")).toBe("/saved");
    expect(safeNextPath("/opportunities?q=1")).toBe("/opportunities?q=1");
  });

  it("rejects open redirects", () => {
    expect(safeNextPath("https://evil.com")).toBe("/");
    expect(safeNextPath("//evil.com")).toBe("/");
    expect(safeNextPath("/\\evil.com")).toBe("/");
    expect(safeNextPath("/admin")).toBe("/");
    expect(safeNextPath("/internal-admin")).toBe("/");
  });
});
