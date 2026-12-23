import { describe, expect, it } from "vitest";
import {
  bloggerCanEditStatus,
  bloggerCanPublish,
  bloggerCanSubmit,
  isPublicBlogStatus,
} from "./blog-workflow";

describe("blog workflow", () => {
  it("only publishes publicly when published flag and status agree", () => {
    expect(isPublicBlogStatus("published", true)).toBe(true);
    expect(isPublicBlogStatus("draft", true)).toBe(false);
    expect(isPublicBlogStatus("published", false)).toBe(false);
  });

  it("lets bloggers edit drafts and in-review posts only", () => {
    expect(bloggerCanEditStatus("draft")).toBe(true);
    expect(bloggerCanEditStatus("in_review")).toBe(true);
    expect(bloggerCanEditStatus("published")).toBe(false);
  });

  it("requires explicit publish permission", () => {
    expect(bloggerCanSubmit("draft")).toBe(true);
    expect(bloggerCanPublish({ canPublishBlog: false, status: "approved" })).toBe(false);
    expect(bloggerCanPublish({ canPublishBlog: true, status: "approved" })).toBe(true);
  });
});
