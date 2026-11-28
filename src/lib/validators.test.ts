import { describe, expect, it } from "vitest";
import { contactMessageSchema, newsletterSubscribeSchema, safeParseEmail } from "./validators";

describe("validators", () => {
  it("accepts valid emails", () => {
    expect(safeParseEmail("Person@Example.com")).toBe("person@example.com");
  });

  it("rejects invalid emails", () => {
    expect(safeParseEmail("not-an-email")).toBeNull();
  });

  it("validates newsletter payload", () => {
    const ok = newsletterSubscribeSchema.safeParse({ email: "a@b.co", firstName: "Ada" });
    expect(ok.success).toBe(true);
  });

  it("validates contact payload", () => {
    const bad = contactMessageSchema.safeParse({ name: "", email: "x", message: "" });
    expect(bad.success).toBe(false);
    const good = contactMessageSchema.safeParse({
      name: "Ada",
      email: "ada@example.com",
      message: "Hello",
    });
    expect(good.success).toBe(true);
  });
});
