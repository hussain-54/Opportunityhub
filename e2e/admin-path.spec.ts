import { test, expect } from "@playwright/test";

test.describe("Private admin path", () => {
  test("/admin returns 404", async ({ page }) => {
    const res = await page.goto("/admin");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /Page not found/i })).toBeVisible();
  });

  test("/internal-admin returns 404", async ({ page }) => {
    const res = await page.goto("/internal-admin");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /Page not found/i })).toBeVisible();
  });

  test("/wp-admin returns 404", async ({ page }) => {
    const res = await page.goto("/wp-admin");
    expect(res?.status()).toBe(404);
  });

  test("dev secret path login is reachable", async ({ page }) => {
    // Dev fallback ADMIN_BASE_PATH when unset
    const res = await page.goto("/fbdevconsole01x/login");
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole("heading", { name: /Admin sign in/i })).toBeVisible();
  });

  test("account login is separate", async ({ page }) => {
    await page.goto("/account/login");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Staff use a separate/i)).toBeVisible();
  });

  test("sitemap and robots do not include admin secrets", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots.toLowerCase()).not.toContain("fbdevconsole");
    expect(robots.toLowerCase()).not.toContain("internal-admin");

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap.toLowerCase()).not.toContain("/admin");
    expect(sitemap.toLowerCase()).not.toContain("internal-admin");
    expect(sitemap.toLowerCase()).not.toContain("fbdevconsole");
  });
});
