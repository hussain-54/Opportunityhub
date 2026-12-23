import { describe, expect, it } from "vitest";
import { sanitizeHtml } from "./sanitize-html";

describe("sanitizeHtml", () => {
  it("keeps basic formatting tags", () => {
    const html = sanitizeHtml('<p>Hello <strong>world</strong></p>');
    expect(html).toContain("<p>");
    expect(html).toContain("<strong>");
    expect(html).toContain("Hello");
  });

  it("strips script tags and event handlers", () => {
    const html = sanitizeHtml('<p onclick="alert(1)">x</p><script>alert(2)</script>');
    expect(html).not.toContain("script");
    expect(html).not.toContain("onclick");
    expect(html).toContain("<p>");
  });

  it("blocks javascript: URLs", () => {
    const html = sanitizeHtml('<a href="javascript:alert(1)">bad</a>');
    expect(html).not.toContain("javascript:");
    expect(html).toContain("<a>");
  });

  it("allows https links and forces noopener on target=_blank", () => {
    const html = sanitizeHtml('<a href="https://example.com" target="_blank">ok</a>');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("returns empty string for empty input", () => {
    expect(sanitizeHtml("")).toBe("");
    expect(sanitizeHtml(null)).toBe("");
  });

  it("keeps safe images and strips unsafe image sources", () => {
    const html = sanitizeHtml('<figure><img src="https://cdn.example/a.jpg" alt="Cover" /><figcaption>Cover</figcaption></figure>');
    expect(html).toContain("<img");
    expect(html).toContain("https://cdn.example/a.jpg");
    const blocked = sanitizeHtml('<img src="javascript:alert(1)" alt="x" />');
    expect(blocked).not.toContain("javascript:");
  });
});
