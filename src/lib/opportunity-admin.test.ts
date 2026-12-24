import { describe, expect, it } from "vitest";
import {
  isPubliclyVisible,
  mapSaveIntent,
  parseOpportunityInput,
  toPgTimestamptz,
  unpublishedWorkflow,
} from "@/lib/opportunity-admin";

const base = {
  slug: "rhodes-scholarship",
  title: "Rhodes Scholarship",
  category_slug: "scholarships",
};

describe("opportunity admin validation", () => {
  it("accepts a minimal valid payload", () => {
    const parsed = parseOpportunityInput(base);
    expect(parsed.slug).toBe("rhodes-scholarship");
    expect(parsed.deadline).toBeNull();
    expect(parsed.host_country_id).toBeNull();
    expect(parsed.source_url).toBeNull();
  });

  it("keeps official source and deadline notes for editorial drafts", () => {
    const parsed = parseOpportunityInput({
      ...base,
      source_url: "https://si.se/en/apply/scholarships/swedish-institute-scholarships-for-global-professionals/",
      deadline: "2027-01-15",
      deadline_note: "University Admissions first round closes 15 January 2027.",
      deadline_confidence: "sourced",
    });
    expect(parsed.source_url).toContain("si.se");
    expect(parsed.deadline).toBe("2027-01-15");
    expect(parsed.deadline_note).toContain("15 January 2027");
    expect(parsed.deadline_confidence).toBe("sourced");
  });

  it("rejects invalid slugs and URLs", () => {
    expect(() => parseOpportunityInput({ ...base, slug: "Bad Slug" })).toThrow(/Slug/);
    expect(() => parseOpportunityInput({ ...base, official_url: "javascript:alert(1)" })).toThrow(
      /URL/,
    );
  });

  it("never publishes on draft intent", () => {
    expect(
      mapSaveIntent("draft", {
        published: true,
        status: "published",
        publishedAt: "2026-01-01T00:00:00.000Z",
      }),
    ).toEqual({
      published: false,
      status: "draft",
      publishedAt: "2026-01-01T00:00:00.000Z",
    });
  });

  it("sets published_at only when publishing", () => {
    const published = mapSaveIntent(
      "publish",
      { published: false, status: "draft", publishedAt: null },
      "2026-12-23T00:00:00.000Z",
    );
    expect(published).toEqual({
      published: true,
      status: "published",
      publishedAt: "2026-12-23T00:00:00.000Z",
    });
  });

  it("keeps a published listing published on ordinary save", () => {
    expect(
      mapSaveIntent("save", {
        published: true,
        status: "published",
        publishedAt: "2026-01-01T00:00:00.000Z",
      }),
    ).toMatchObject({ published: true, status: "published" });
  });

  it("maps unpublish to archived and hidden", () => {
    expect(unpublishedWorkflow("2026-01-01T00:00:00.000Z")).toEqual({
      published: false,
      status: "archived",
      publishedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(isPubliclyVisible({ published: true, status: "archived" })).toBe(false);
    expect(isPubliclyVisible({ published: true, status: "published" })).toBe(true);
    expect(isPubliclyVisible({ published: false, status: "draft" })).toBe(false);
  });

  it("normalizes Date timestamps before writing timestamptz", () => {
    expect(toPgTimestamptz(new Date("2026-01-01T00:00:00.000Z"))).toBe("2026-01-01T00:00:00.000Z");
    expect(toPgTimestamptz("Wed Dec 23 2026 21:34:14 GMT+0500 (Pakistan Standard Time)")).toBe(
      "2026-12-23T16:34:14.000Z",
    );
    expect(toPgTimestamptz(null)).toBeNull();
  });
});
