import { test, expect } from "@playwright/test";

test.describe("Conventional admin path", () => {
  test("/admin/login is reachable", async ({ page }) => {
    const res = await page.goto("/admin/login");
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole("heading", { name: /Admin sign in/i })).toBeVisible();
  });

  test("/admin/login survives refresh", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByRole("heading", { name: /Admin sign in/i })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: /Admin sign in/i })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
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

  test("unauthenticated /admin dashboard redirects to login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 15_000 });
  });

  test("account login is separate", async ({ page }) => {
    await page.goto("/account/login");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Staff use a separate/i)).toBeVisible();
  });

  test("sitemap and robots do not include internal admin secrets", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots.toLowerCase()).not.toContain("fbdevconsole");

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap.toLowerCase()).not.toContain("internal-admin");
    expect(sitemap.toLowerCase()).not.toContain("fbdevconsole");
  });
});
