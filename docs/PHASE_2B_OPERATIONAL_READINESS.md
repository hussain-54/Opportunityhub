# Phase 2B — Operational Readiness

**Date:** 2026-12-16  
**Scope:** Neon + Better Auth + R2 operational completion (no Vercel Production / cutover).  
**Prior:** Phase 2A security remediation GO.

## Final verdict: **NO-GO** — Not ready for Vercel Preview testing

Critical gaps remain: live HTTP admin/MFA browser journey was **not** verified (dev server API routes hang / Playwright Chromium missing); R2 credentials absent; production data export not run. Code and Neon SQL paths for admin bootstrap, opportunity lifecycle, and authz gates are in place.

---

## 1. Neon database status

| Check | Result |
|--------|--------|
| Connection (`DATABASE_URL`) | **PASS** — PostgreSQL 18.7 |
| Table inventory | **PASS** — 34 public tables; all required present (incl. `session_mfa_assurance`, `"twoFactor"`) |
| Migrations `001`–`003` | **PASS** (applied earlier) |
| Migrations `004`–`005` | **PASS** — rename `two_factor` → `"twoFactor"`; add `verified` / `failedVerificationCount` / `lockedUntil` |
| FK / indexes | **PASS** — 27 FKs, 57 indexes (inventory snapshot) |
| Disposable CRUD | **PASS** — `scripts/migrate/verify-neon-crud.mjs` |
| Opportunity lifecycle SQL | **PASS** — draft→publish→edit→unpublish→delete |
| Supabase in `src/` | **PASS** — zero matches |
| App HTTP `/api/health` | **PARTIAL** — succeeded once; later requests hung (Nitro/Vite instability in this environment) |

Inventory artifact (gitignored): `docs/_phase2b_neon_inventory.json` when regenerated via `node scripts/migrate/inventory-neon.mjs`.

---

## 2. Admin account status

| Check | Result |
|--------|--------|
| Provision script (Neon + Better Auth) | **PASS** — [`scripts/provision-super-admin.mjs`](../scripts/provision-super-admin.mjs) rewritten; no public endpoint |
| Password hashing | **PASS** — `better-auth/crypto` `hashPassword` / `verifyPassword` |
| Account created | **PASS** — `super_admin` in Neon; credentials only in `.super-admin-credentials.local` (gitignored) |
| Password verify (offline) | **PASS** — `scripts/migrate/verify-admin-password.mjs` |
| Live `/admin/login` + MFA browser | **FAIL** — not completed (Playwright Chromium missing; API routes unreliable under local Vite) |
| Session MFA assurance (code) | **PASS** — Phase 2A `session_mfa_assurance` + `verifyTotpAndGrantMfa` |
| Login 2FA redirect fix | **PASS** (code) — [`internal-admin.login.tsx`](../src/routes/internal-admin.login.tsx) routes `twoFactorRedirect` → `/admin/mfa` |
| MFA page mid-login (no session) | **PASS** (code) — challenge UI without forcing login redirect |

### How you get admin access

1. Set in `.env.local` (never commit):  
   `SUPER_ADMIN_EMAIL=your@email.com`  
   Optional: `SUPER_ADMIN_TEMP_PASSWORD=...` (else generated)
2. Run: `node scripts/provision-super-admin.mjs`  
   - Aborts if another admin exists unless `SUPER_ADMIN_FORCE=true`  
   - Reset password: `SUPER_ADMIN_RESET_PASSWORD=true`
3. Open `.super-admin-credentials.local` (gitignored) for the one-time password.
4. Visit `/admin/login` → change password if prompted → enroll/verify TOTP on `/admin/mfa` → dashboard.  
   Enrollment alone is not enough; session must get `session_mfa_assurance` via verify.
5. Delete `.super-admin-credentials.local` after first successful MFA-verified access.

A disposable ops account was provisioned for this phase (`phase2b-ops@futurebridge.local`). Prefer re-running the provisioner with **your** email (`SUPER_ADMIN_FORCE=true` if needed) before Preview.

---

## 3. Opportunity management results

| Operation | Result |
|-----------|--------|
| Create draft (Neon) | **PASS** |
| Publish / public filter | **PASS** |
| Edit | **PASS** |
| Unpublish | **PASS** |
| Delete | **PASS** |
| UI admin CRUD browser | **FAIL** — not run (server/e2e blockers) |

Script: `node scripts/migrate/verify-opportunity-lifecycle.mjs`

---

## 4. Admin dashboard / authz audit

| Check | Result |
|--------|--------|
| Static gate on all `internal-admin.*` handlers | **PASS** — `ADMIN_AUTHZ_AUDIT_OK` (`scripts/migrate/audit-admin-authz.mjs`) |
| Live section CRUD in browser | **FAIL** — not executed |

---

## 5. R2 upload / download / delete

| Check | Result |
|--------|--------|
| Store durable `r2:key` (not signed URL) | **PASS** (code) — [`admin-utils.ts`](../src/lib/admin-utils.ts), [`media-url.ts`](../src/lib/media-url.ts) |
| Fresh signed URL on content read | **PASS** (code) — [`content.ts`](../src/lib/content.ts) |
| Secure upload endpoint | **PASS** (code) — `/api/admin/upload-image` + `requireAdminMfa` |
| Live upload/sign/delete | **FAIL** — missing credentials |

**Provide these env vars (server-only):**

- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET` (e.g. `opportunity-images`)

### Supabase → R2 media procedure (when keys exist)

1. `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` → `node scripts/migrate/export-storage.mjs`
2. Configure R2 env → `node scripts/migrate/r2-copy-from-backup.mjs`
3. Remap `media.url` / opportunity `image` to `r2:<key>`; keep `media.path` as object key.
4. Do not delete Supabase Storage until post-cutover approval.

---

## 6. Data migration status

| Item | Result |
|------|--------|
| Paginated export | **PASS** (script) — `export-supabase.mjs` |
| Auth users export | **PASS** (script) — `export-auth-users.mjs` |
| Import bookmarks + recovery codes | **PASS** (script order) |
| Account upsert idempotency | **PASS** (script) |
| Count reconciliation | **PASS** (script) — `verify-counts.mjs` |
| Production export/import run | **FAIL** — `SUPABASE_SERVICE_ROLE_KEY` missing; **not run** (by design without approval) |
| Password hashes | Unknown until export; bcrypt `$2*` imported, else `must_change_password` |
| MFA | Re-enroll required (not portable) |

---

## 7. E2E test results

| Suite | Result |
|-------|--------|
| Unit tests | **PASS** — 56 tests |
| `tsc --noEmit` | **PASS** |
| Playwright operational | **FAIL** — Chromium not installed in agent cache; webServer/Nitro hangs |
| Smoke (prior) | Existing `e2e/smoke.spec.ts` present; not re-run successfully this phase |

Spec added: [`e2e/operational.spec.ts`](../e2e/operational.spec.ts) (login/MFA/journey — blocked on browser + server).

---

## 8. Missing credentials

| Variable | Status |
|----------|--------|
| `DATABASE_URL` | SET |
| `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL` | SET (local) |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` | **MISSING** |
| `SUPABASE_SERVICE_ROLE_KEY` | **MISSING** |
| `SUPER_ADMIN_EMAIL` (your real inbox) | Set before production-like Preview |

---

## 9. Vercel Preview checklist (do not touch Production)

Required:

- `DATABASE_URL` (prefer Neon **non-production** branch for first Preview)
- `BETTER_AUTH_SECRET` (≥32 chars)
- `BETTER_AUTH_URL` = exact Preview origin
- `SITE_URL` / `NEXT_PUBLIC_SITE_URL` = same origin
- R2 four vars above
- Cookie: `Secure` when `NODE_ENV=production` (already in [`auth.ts`](../src/lib/auth.ts))

Optional: `CRON_SECRET`, Resend, Upstash, Turnstile.

**Do not deploy or change Vercel Production without explicit approval.**

---

## 10. Remaining blockers (must clear for Preview GO)

1. Stabilize TanStack/Vite/Nitro local (or Preview) server so `/api/auth` and admin routes respond.
2. Complete live admin login → password change → TOTP → dashboard → logout in a browser.
3. Provide R2 credentials and pass one upload/sign/delete.
4. Install Playwright browsers (`npx playwright install chromium`) and pass `e2e/operational.spec.ts`.
5. Confirm Better Auth schema check no longer reports missing `twoFactor` under Preview runtime (migrations `004`/`005` applied on Neon).

---

## 11. Code / script deliverables this phase

- Neon inventory + opportunity lifecycle + admin password verify + authz audit scripts under `scripts/migrate/`
- Neon Better Auth `provision-super-admin.mjs`
- R2 key refs + content signing
- Migrate script hardening (pagination, auth export, bookmarks, counts)
- Login/MFA flow fixes for 2FA challenge
- DB migrations `004`, `005`
- `.env.example` Preview/bootstrap vars
- `e2e/operational.spec.ts`

---

## Restrictions honored

No Vercel Production changes, no deploy, no Supabase data deletion, no MFA bypass, no production import without approval, no UI redesign.
