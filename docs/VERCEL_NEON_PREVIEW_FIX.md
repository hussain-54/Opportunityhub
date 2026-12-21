# Vercel + Neon Preview database fix

Preview-only repair so FutureBridge can publish opportunities on Vercel Preview. Production environment variables, the Neon Production branch, and the Production domain were not changed.

## Root cause

Vercel Preview had no usable `DATABASE_URL` / `DATABASE_URL_UNPOOLED`. The app runtime requires `DATABASE_URL` (pooled Neon connection). Without it, server code threw `DATABASE_URL is required (Neon connection string)`.

`DATABASE_URL_UNPOOLED` is not read by the current app runtime. It was still configured on Preview for operational completeness.

Preview `BETTER_AUTH_URL`, `SITE_URL`, and `NEXT_PUBLIC_SITE_URL` still pointed at an older Preview host (`opportunityhub-i9ekerzwp-…`). Unique Preview hosts change every deploy, so a stale auth origin can break cookies. Preview auth now prefers `VERCEL_URL` when `VERCEL_ENV=preview`.

## Source changes

- `src/routes/api.health.ts` — real `dbHealth()` check; HTTP 503 when the database is unreachable; non-secret `neonBranchHint` (`preview` / `production` / `other`).
- `src/lib/auth.ts` — on Preview only, Better Auth `baseURL` uses the current `VERCEL_URL` origin first.

No new database abstraction. No migrations were run. Preview schema was already present.

## Vercel environment (Preview only)

Project: `opportunityhub`

Configured as Preview Secrets:

- `DATABASE_URL` — Neon `preview` pooled host
- `DATABASE_URL_UNPOOLED` — Neon `preview` direct host

Confirmed present on Preview, not Production:

- `PREVIEW_ADMIN_PASSWORD_ONLY=true`
- existing Preview auth/admin secrets

`vercel env pull` cannot read Secret values (it returns a short placeholder). Runtime health is the source of truth: `databaseUrl: true`, `database: true`, `neonBranchHint: "preview"`.

## Neon branch used

Neon project: `futurebridge` (`damp-water-55901110`)

| Branch | ID | Role |
| --- | --- | --- |
| `preview` | `br-morning-heart-bdlz2hfq` | Used for Vercel Preview |
| `preview/main` | `br-lively-mode-bds54rm8` | Present; **not** used for this Preview fix |
| `production` | `br-autumn-water-bddh9o1v` | Untouched |
| `vercel-dev` | `br-empty-thunder-bd1mmd9d` | Untouched |

Preview pooled host: `ep-tiny-pine-bd8czjbe-pooler.c-8.us-east-2.aws.neon.tech`  
Production host `ep-dry-meadow-…` was not used for Preview.

Preview schema at verification time: 34 public tables, required auth/content tables present, 27 foreign keys, 57 indexes, 1 Super Admin with TOTP still enabled, 1 category, 8 regions, 0 countries, 0 organizations, 0 leftover opportunities after cleanup.

No reset, drop, or Production migration.

## Deployment

Preview only. `vercel --prod` was not used. `main` was not pushed as part of this fix.

- URL: https://opportunityhub-7htrb0yez-hussain-54s-projects.vercel.app
- Inspect: https://vercel.com/hussain-54s-projects/opportunityhub/4CnE6zkJDHei5fu6batmHB2gtaD6
- Target: Preview
- Status: Ready

Admin sign-in: https://opportunityhub-7htrb0yez-hussain-54s-projects.vercel.app/admin/login

Vercel Authentication still gates ordinary browser visits to the Preview URL. Runtime checks used `vercel curl`, which bypasses deployment protection.

## Health check

`GET /api/health` on the Preview deployment returned HTTP 200:

- `ok: true`
- `databaseUrl: true`
- `database: true`
- `neonBranchHint: "preview"`
- `vercelEnv: "preview"`
- `previewPasswordOnlyPolicy: true`
- no `missing_database_url`

The health payload does not include connection strings or credentials.

## Authentication

Preview password-only Super Admin policy remained enabled. Production MFA was not weakened.

Verified on this Preview deployment:

- password sign-in, `twoFactorRedirect=false`
- session established
- no fake MFA assurance
- TOTP enrollment preserved
- dashboard loads
- opportunities page loads
- session persists
- sign-out works
- second login works

## Publishing test

Disposable Preview opportunities were created through the admin server functions, then unpublished and deleted.

- create draft: PASS
- edit: PASS
- publish: PASS
- public listing: PASS
- public detail: PASS
- search: PASS
- unpublish hides listing/detail: PASS
- cleanup: PASS

Also loaded while signed in: admin categories, countries, regions, organizations, opportunities.

Public category and region pages loaded. Preview currently has no country or organization rows; missing-slug pages failed safely without a database error.

## Local checks

- TypeScript: PASS
- Lint: PASS (0 errors; existing CRLF/prettier warnings)
- Unit tests: PASS (16 files, 62 tests)
- Production build: PASS
- Playwright: NOT PASS. Port 3000 was already serving a different local app, and a FutureBridge Vite server on port 3001 timed out in the Nitro/Vite dev worker. Preview browser e2e is also blocked by Vercel Authentication. Preview runtime checks above did run.

## Remaining blockers

1. Browser access to the Preview URL still requires Vercel Authentication / project SSO.
2. Preview `BETTER_AUTH_URL` / `SITE_URL` still name an older Preview host. Runtime Preview auth now ignores that stale origin, but the dashboard values can be updated to the current Preview URL if desired.
3. If the Vercel dashboard still shows **Needs Attention** on `PREVIEW_ADMIN_PASSWORD_ONLY`, open that Preview variable, confirm the value is `true`, and save. Runtime health currently reports the policy as enabled.
4. Preview catalog data is sparse (no countries or organizations). That is existing Preview data, not a connection failure.
5. Production was not modified. A read-only `GET https://www.futurbridge.online/api/health` currently returned `ok: true` and `database: true` with `previewPasswordOnlyPolicy: false`. If the dashboard still shows Production `DATABASE_URL` as Needs Attention, that is a separate Production task and needs explicit approval before any Production env change.

Do not point Production at the Preview database.

## Re-enable MFA on Preview

1. In Vercel, open the **Preview** environment only.
2. Remove `PREVIEW_ADMIN_PASSWORD_ONLY`, or set it to `false`.
3. Redeploy Preview. Do not promote that deploy to Production unless a Production release is intended.
4. Sign in at `/admin/login` with the Super Admin email and password.
5. Complete the authenticator challenge. The existing TOTP secret is reused.

See also `docs/PREVIEW_PASSWORD_ONLY_ADMIN.md`.
