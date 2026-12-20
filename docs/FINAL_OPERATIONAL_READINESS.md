# FutureBridge — Final Operational Readiness

**Date:** 2026-12-20  
**Scope:** Local + Neon Preview branch + Vercel Preview only. No Production deploy, domain, or env cutover.

## Verdict

**CONDITIONAL GO for Preview testing.**

Password + TOTP admin access works on the Preview Neon branch, including session MFA assurance and dashboard counts. A published opportunity is visible on the public listing/detail of the Preview deployment when the request can reach the app. Remaining gaps: Cloudflare R2 credentials are unset, and Vercel Authentication currently gates the Preview URL for unauthenticated browsers.

Production was **not** deployed (`vercel --prod` was not used).

**Latest Preview URL:** https://opportunityhub-ouuq1qha8-hussain-54s-projects.vercel.app  
**Inspect:** https://vercel.com/hussain-54s-projects/opportunityhub/AjioeCN7F4bZgUgHEyzx8vBnMvfK

---

## PASS / FAIL

| Area | Result | Evidence |
|------|--------|----------|
| Vercel Preview build | **PASS** | Preview deployment `READY` (TanStack Start / Nitro, Node 22.x) |
| Local `/api/*` smoke | **PASS** | `SMOKE_OK 5/5` against `http://localhost:3000` |
| Neon Preview branch | **PASS** | `.env.local` `NEON_BRANCH=preview`, host `ep-tiny-pine-bd8czjbe-pooler…` |
| Admin password sign-in | **PASS** | Local HTTP `twoFactorRedirect=true`; Preview HTTP same |
| Live MFA (no bypass) | **PASS** | Local Chrome: login → TOTP → dashboard → refresh → logout. Preview HTTP: sign-in → `verifyTotpAndGrantMfa` → `session_mfa_assurance` → dashboard counts → sign-out (`PREVIEW_MFA_HTTP_OK`) |
| Playwright Chromium install | **FAIL** | Windows sandbox `EPERM` on `chrome_elf.dll` |
| Playwright with system Chrome | **PASS** | Full suite earlier: 22 passed, 2 skipped. Operational re-run on localhost: 4 passed |
| Opportunity publish + public visibility | **PASS** | Local and Preview: published row appears on list/detail; unpublished detail 404 |
| Preview health / admin / sign-in / publish smoke | **PASS** | `PREVIEW_SMOKE_OK` via `vercel curl` (protection bypass) |
| Unauthenticated browser open of Preview URL | **FAIL** | Redirects to Vercel login (`ssoProtection: all_except_custom_domains`) |
| R2 image upload/sign/delete | **FAIL** | `R2_*` unset; UI degrades with “R2 not configured” |
| Production deploy / cutover | **NOT RUN** | Out of scope |

The Preview database currently has no leftover opportunity rows after disposable checks. Publish visibility was verified with temporary published records that were unpublished and deleted.

---

## What was fixed in this pass

1. **Admin MFA bounce:** `/admin/mfa` is a mid-login TOTP challenge with only the Better Auth 2FA cookie. The admin layout treated “no session” as logged-out and sent the browser back to `/admin/login`. The layout now leaves the MFA route alone.
2. **MFA verify cookies:** `auth.api.verifyTOTP` succeeds server-side, but Set-Cookie was not forwarded, so the follow-up session lookup failed with “Session missing after MFA verification.” Cookies are now copied onto the Start response and the post-verify session read.
3. **Preview auth origin:** unique Preview hosts are trusted via `VERCEL_URL` when `VERCEL_ENV=preview`. Preview env `BETTER_AUTH_URL` still points at the first Preview host (`opportunityhub-i9ekerzwp…`); the latest unique URL completed sign-in and MFA anyway.
4. **Playwright login race:** the operational admin test now waits for hydration and asserts the credential fields before submit.

---

## Admin access (no secrets)

1. Read the gitignored file `.super-admin-credentials.local` for the Preview ops account email and password.
2. Open `/admin/login` on local `http://localhost:3000` or on the Preview URL **after** passing Vercel Authentication if protection is still on.
3. Complete the TOTP challenge on `/admin/mfa`. Enrollment alone is not enough; this session must verify.
4. Confirm `/admin` loads, refresh still works, then Sign out.
5. Do not commit the credentials file. Delete it after the intended operator has enrolled their own authenticator.

The Preview database already has MFA enrolled for the ops account (`must_change_password = 0`).

---

## How to re-check

```bash
# Local API
node scripts/smoke-api.mjs

# Local browser journey (system Chrome; bundled Chromium may EPERM on Windows)
# PLAYWRIGHT_CHANNEL=chrome PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test e2e/operational.spec.ts

# Preview (uses Vercel protection bypass)
node scripts/migrate/verify-preview-deploy.mjs https://opportunityhub-ouuq1qha8-hussain-54s-projects.vercel.app
node scripts/migrate/verify-preview-mfa-http.mjs https://opportunityhub-ouuq1qha8-hussain-54s-projects.vercel.app
```

Preview env (Preview scope only): `DATABASE_URL` (Neon `preview` branch), `BETTER_AUTH_SECRET`, `ADMIN_BASE_PATH`, `REQUIRE_UPSTASH=false`, plus `BETTER_AUTH_URL` / `SITE_URL` / `NEXT_PUBLIC_SITE_URL`. Production env was not modified.

---

## Remaining blockers

1. **R2 credentials missing.** Set server-only `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`. Until then, image upload stays disabled and the rest of the app continues.
2. **Vercel Authentication on Preview.** Unauthenticated visitors hit the Vercel login wall. Smoke and MFA used `vercel curl` protection bypass. Disable Preview protection only if the Preview URL must be publicly readable without a Vercel account. Production protection was left unchanged.
3. **Local git working tree is dirty.** Fixes are on disk and were uploaded by the Preview CLI deploy; they are not committed or pushed.
4. **Production** remains the previous deployment. This pass did not run `vercel --prod`.

---

## Out of scope (honoured)

- No UI redesign
- No Production env, domain, or cutover
- No MFA bypass
- No Supabase disable
- No destructive Supabase import
