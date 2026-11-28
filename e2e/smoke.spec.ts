import { test, expect } from "@playwright/test";

test.describe("FutureBridge smoke", () => {
  test("home loads with brand and primary CTA paths", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/FutureBridge/i);
    await expect(page.getByRole("link", { name: /skip to content/i })).toBeAttached();
    await expect(page.locator("main#main-content")).toBeVisible();
  });

  test("opportunities filters page is reachable", async ({ page }) => {
    await page.goto("/opportunities");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("subscribe page shows newsletter form", async ({ page }) => {
    await page.goto("/subscribe");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
  });

  test("submit opportunity form is reachable", async ({ page }) => {
    await page.goto("/submit");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("legacy /admin is not found", async ({ page }) => {
    const res = await page.goto("/admin");
    expect(res?.status()).toBe(404);
  });

  test("legacy /auth redirects to account login", async ({ page }) => {
    await page.goto("/auth");
    await expect(page).toHaveURL(/\/account\/login/);
  });

  test("robots, sitemap, and rss respond", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    expect(await robots.text()).toContain("Sitemap:");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("<urlset");

    const feed = await request.get("/feed.xml");
    expect(feed.ok()).toBeTruthy();
    expect(await feed.text()).toContain("<rss");
  });
});
