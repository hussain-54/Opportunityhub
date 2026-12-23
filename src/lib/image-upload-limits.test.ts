import { describe, expect, it } from "vitest";
import { validateAdminImageFile } from "@/lib/image-upload-limits";

describe("admin image upload limits", () => {
  it("accepts a small jpeg", () => {
    expect(validateAdminImageFile({ type: "image/jpeg", size: 1200 })).toBeNull();
  });

  it("rejects unsupported types and oversized files", () => {
    expect(validateAdminImageFile({ type: "application/pdf", size: 1200 })).toMatch(/Unsupported/);
    expect(validateAdminImageFile({ type: "image/png", size: 9 * 1024 * 1024 })).toMatch(/8MB/);
  });
});
