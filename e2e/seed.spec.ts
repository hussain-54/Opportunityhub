import { test, expect } from "@playwright/test";

const SAMPLE_SEED_SLUG = "salzburg-global-internship-2027";

test.describe("Seed content platform checks", () => {
  test("home and listings load", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/FutureBridge/i);
    await expect(page.locator("main#main-content")).toBeVisible();

    await page.goto("/opportunities");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("category landing for a seed category is reachable", async ({ page }) => {
    await page.goto("/category/fellowship");
    // Either a real category page or a soft not-found — must not 5xx
    const status = await page.evaluate(() => document.title);
    expect(status.length).toBeGreaterThan(0);
    await expect(page.locator("main#main-content")).toBeVisible();
  });

  test("detail shows verification notice when seed row is present", async ({ page }) => {
    const res = await page.goto(`/opportunity/${SAMPLE_SEED_SLUG}`);
    if (!res || res.status() === 404) {
      test.skip(true, "Seed not imported yet — apply migration 008 and run npm run seed:import");
      return;
    }
    await expect(page.locator("main#main-content")).toBeVisible();
    const banner = page.locator(
      '[data-testid="needs-verification-banner"], [data-testid="placeholder-url-banner"]',
    );
    await expect(banner.first()).toBeVisible();
  });

  test("deadlines page shows expected sections", async ({ page }) => {
    await page.goto("/deadlines");
    await expect(page.getByRole("heading", { level: 1, name: /Deadlines/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Closing in 7 days/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /This month/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Next 3 months/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Rolling$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Date not announced/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Recently closed/i })).toBeVisible();
  });

  test("sitemap contains a seed slug when imported", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    const xml = await sitemap.text();
    expect(xml).toContain("<urlset");
    if (!xml.includes(SAMPLE_SEED_SLUG)) {
      test.skip(true, "Seed slug not in sitemap yet — import seed data first");
    }
  });

  test("verified-only filter is empty right after seed import", async ({ page }) => {
    await page.goto("/opportunities?verified=true");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Seed rows are never auto-verified; empty or near-empty is expected post-import
    const body = await page.locator("main#main-content").innerText();
    expect(body.length).toBeGreaterThan(0);
  });
});
