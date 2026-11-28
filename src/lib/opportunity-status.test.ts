import { describe, expect, it } from "vitest";
import { getDeadlineStatus, isOpportunityOpen } from "./opportunity-status";

describe("opportunity-status", () => {
  it("marks past deadlines closed", () => {
    expect(getDeadlineStatus("2000-01-01")).toBe("closed");
    expect(isOpportunityOpen("2000-01-01")).toBe(false);
  });

  it("marks future deadlines open", () => {
    expect(getDeadlineStatus("2099-12-31")).toBe("open");
    expect(isOpportunityOpen("2099-12-31")).toBe(true);
  });

  it("treats missing deadlines as unknown/open for listings", () => {
    expect(getDeadlineStatus(null)).toBe("unknown");
    expect(isOpportunityOpen(null)).toBe(true);
  });
});
