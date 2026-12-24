import { test, expect } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

function loadCreds() {
  const file = path.resolve(".super-admin-credentials.local");
  if (!existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  const email = /SUPER_ADMIN_EMAIL=(.+)/.exec(text)?.[1]?.trim();
  const password = /SUPER_ADMIN_TEMP_PASSWORD=(.+)/.exec(text)?.[1]?.trim();
  const totp = /E2E_TOTP_SECRET=(.+)/.exec(text)?.[1]?.trim();
  if (!email || !password) return null;
  return { email, password, totp };
}

test.describe("staff access", () => {
  test("anonymous users cannot open the admin console", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 15_000 });
  });

  test("anonymous users cannot open the blogger console", async ({ page }) => {
    await page.goto("/blogger");
    await expect(page).toHaveURL(/\/blogger\/login/, { timeout: 15_000 });
  });

  test("admin login form is usable on a phone viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/admin/login");
    await expect(page.getByRole("heading", { name: /Admin sign in/i })).toBeVisible();
    await expect(page.locator('#main-content input[type="email"]')).toBeVisible();
  });

  test("blogger login form is usable on a phone viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/blogger/login");
    await expect(page.getByRole("heading", { name: /Blogger sign in/i })).toBeVisible();
  });

  test("password login reaches dashboard, opportunities, and reviews when credentials exist", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const creds = loadCreds();
    test.skip(!creds, "Missing .super-admin-credentials.local");

    await page.goto("/admin/login");
    await page.waitForFunction(() => {
      const form = document.querySelector("#main-content form");
      return Boolean(form && Object.keys(form).some((key) => key.startsWith("__react")));
    });
    const signIn = page.waitForResponse(
      (res) => res.url().includes("/api/auth/sign-in/email") && res.request().method() === "POST",
      { timeout: 20_000 },
    );
    await page.locator('#main-content input[type="email"]').fill(creds!.email);
    await page.locator('#main-content input[type="password"]').first().fill(creds!.password);
    await page.getByRole("button", { name: /sign in/i }).click();
    const signInRes = await signIn;
    if (signInRes.status() === 429) {
      test.skip(true, "Auth rate limit is active for this local Preview session.");
    }
    if (!signInRes.ok()) {
      const body = await signInRes.text();
      throw new Error(`Sign-in HTTP ${signInRes.status()}: ${body.slice(0, 180)}`);
    }
    await page.waitForURL(/\/admin\/?(mfa|change-password)?$/, { timeout: 20_000 });

    if (page.url().includes("change-password") || page.url().includes("/mfa")) {
      test.skip(true, "This environment requires password change or MFA before dashboard checks.");
    }

    await expect(page.getByText(/Manage every piece of content on FutureBridge/i)).toBeVisible({
      timeout: 20_000,
    });
    await page.goto("/admin/opportunities");
    await expect(page.getByRole("heading", { name: /opportunities/i })).toBeVisible();
    await page.goto("/admin/reviews");
    await expect(page.getByRole("heading", { name: /editorial reviews/i })).toBeVisible();
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: /users/i })).toBeVisible();
  });
});
