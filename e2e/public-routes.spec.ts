import { test, expect } from "@playwright/test";

const publicPaths = [
  "/",
  "/opportunities",
  "/search",
  "/deadlines",
  "/blog",
  "/guidelines",
  "/about",
  "/contact",
  "/subscribe",
  "/advertise",
  "/editorial-policy",
  "/privacy",
  "/terms",
  "/disclaimer",
  "/category/scholarships",
  "/category/fellowships",
  "/region/africa",
  "/region/worldwide",
  "/country/kenya",
];

test.describe("public routes", () => {
  for (const path of publicPaths) {
    test(`${path} does not 500`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      const res = await page.goto(path);
      expect(res?.status() ?? 0).toBeLessThan(500);
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }

  test("unknown category is 404", async ({ page }) => {
    const res = await page.goto("/category/this-category-does-not-exist");
    expect(res?.status()).toBe(404);
  });

  test("rss alias redirects to feed", async ({ request }) => {
    const res = await request.get("/rss", { maxRedirects: 0 });
    expect([301, 302, 307, 308]).toContain(res.status());
  });

  test("mobile drawer opens", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const menu = page.getByRole("button", { name: /open menu/i });
    await expect(menu).toBeVisible();
    await expect(async () => {
      await menu.click();
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 15_000 });
    await expect(page.getByRole("dialog").getByRole("link", { name: /^opportunities$/i })).toBeVisible();
  });

  test("homepage shows live catalogue empty states", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/next opportunity starts here/i);
    await expect(page.getByText(/published listing/i)).toBeVisible();
  });

  test("search route accepts a query", async ({ page }) => {
    await page.goto("/search?q=scholarship");
    await expect(page.getByRole("heading", { level: 1, name: /search/i })).toBeVisible();
  });
});
