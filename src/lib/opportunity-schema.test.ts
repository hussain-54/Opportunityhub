import { describe, expect, it } from "vitest";
import { opportunityJsonLd } from "./opportunity-schema";
import type { Opportunity } from "@/data/opportunities";

const base = {
  slug: "example",
  title: "Example",
  excerpt: "Summary",
  organizer: "Org",
  country: "Kenya",
  publishedAt: "2026-01-01",
  deadline: "2026-06-01",
  category: "scholarships",
} as Opportunity;

describe("opportunityJsonLd", () => {
  it("uses EducationalOccupationalProgram for scholarships", () => {
    expect(opportunityJsonLd(base, "example")["@type"]).toBe("EducationalOccupationalProgram");
  });
  it("uses JobPosting only for jobs", () => {
    expect(opportunityJsonLd({ ...base, category: "jobs" }, "example")["@type"]).toBe("JobPosting");
  });
  it("uses Event for conferences", () => {
    expect(opportunityJsonLd({ ...base, category: "conferences" }, "example")["@type"]).toBe("Event");
  });
});
