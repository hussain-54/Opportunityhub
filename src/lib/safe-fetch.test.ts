import { describe, expect, it } from "vitest";
import { safeFetch } from "./safe-fetch";

describe("safeFetch", () => {
  it("blocks localhost", async () => {
    await expect(safeFetch("http://127.0.0.1/")).rejects.toThrow(/Private|local/i);
  });

  it("blocks metadata IP", async () => {
    await expect(safeFetch("http://169.254.169.254/latest/meta-data/")).rejects.toThrow(
      /Private|local/i,
    );
  });

  it("rejects non-http schemes", async () => {
    await expect(safeFetch("file:///etc/passwd")).rejects.toThrow(/http/i);
  });
});
