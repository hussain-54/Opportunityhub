# FutureBridge Phase 2 — Production Migration Readiness Audit

**Date:** 2026-12-16  
**Scope:** Post–code-migration readiness for **staging** (Vercel Preview).  
**Production cutover:** NOT performed. Supabase production untouched. Vercel Production env not modified.

**Final verdict: NO-GO — not ready for staging.**

Do not treat this as production readiness. Production data, live auth, and media have not been verified end-to-end.

---

## 1. Completed checks

| Area | Check | Result |
|------|--------|--------|
| Code migration | Supabase client removed from `src/` + `package.json` | PASS |
| Neon | Project linked; schema applied; 33 public tables | PASS |
| Neon | Disposable CRUD smoke (`scripts/migrate/verify-neon-crud.mjs`) | PASS (prior run) |
| Build | `tsc` / lint / unit tests / production build (Phase 1 report) | PASS (prior run) |
| Auth code | Better Auth installed; `/api/auth/$`; email/password; TOTP plugin wired | PASS (code present) |
| Cookies | `httpOnly: true`, `sameSite: "lax"`, `secure` when `NODE_ENV===production` | PASS (config) |
| Session TTL | `expiresIn` 7d, `updateAge` 1d | PASS (config) |
| Permissions matrix | `can()` requires `aal2` for admin/sensitive actions | PASS (unit-tested matrix) |
| Public content | Opportunity/blog loaders default to `published = true` | PASS |
| Bookmarks | Server fns filter by `session.userId` | PASS |
| Reports / contact | Public insert paths exist (parity with RLS “anyone can insert”) | PASS |
| R2 helpers | Server-only creds; MIME allowlist; 8MB cap; 1h signed GET | PASS (code) |
| Migrate scripts | Export/import/auth/R2/apply/verify scripts exist under `scripts/migrate/` | PASS (present) |
| Secrets hygiene | `.env` / `.env.local` / `backups/` / `.neon` gitignored | PASS |
| Docs | `.env.example` lists Neon / Better Auth / R2 / export placeholders | PASS |

---

## 2. Failed checks

| Area | Check | Result | Severity |
|------|--------|--------|----------|
| MFA session semantics | `mfaVerified` must not equal enrollment (`twoFactorEnabled`) | **FAIL** — `src/lib/session.ts` sets `mfaVerified: twoFactorEnabled` | **Critical** |
| Admin server authz | Sensitive `createServerFn` mutations require MFA-verified session | **FAIL** — most use role-only `assertAdmin()` or **no auth at all** | **Critical** |
| Unauthenticated writes | Taxonomy/ops admin mutations gated server-side | **FAIL** — see §3 | **Critical** |
| RLS parity proof | Every former RLS policy has equivalent server gate | **FAIL** — incomplete; gaps listed in §3 | **Critical** |
| Data export | Supabase full export run | **FAIL** — `SUPABASE_SERVICE_ROLE_KEY` missing; `backups/supabase-export` absent | Blocker |
| Auth user export | `auth_users.json` exporter | **FAIL** — no script; file expected manually | Blocker |
| Data import | Neon import + count reconciliation | **FAIL** — not run; import gaps (§5) | Blocker |
| Password hashes | bcrypt compatibility verified against real rows | **FAIL** — no export | Blocker |
| R2 credentials | Account + keys configured | **FAIL** — all R2 env vars missing locally | Blocker |
| Media migration | Objects copied; `media` keys remapped | **FAIL** — no storage backup | Blocker |
| Upload UX | Client `ImageUploader` → server R2 upload path | **FAIL** — calls `uploadImage` from client module (needs server fn) | High |
| Media delete | DB delete also deletes R2 object | **FAIL** — `deleteMedia` drops row only | Medium |
| Signed URL persistence | Storing 1h signed URLs in `media.url` / opportunity `image` | **FAIL** — URLs expire; need key-based refresh | High |
| E2E | Real flows against Neon + cookies + MFA + R2 | **FAIL** — not executed (no seed users / R2) | Blocker |
| Bearer compatibility | Legacy Supabase JWT Bearer on app APIs | **FAIL** — removed; cron uses `CRON_SECRET` Bearer only | Documented gap |
| Staging deploy | Vercel Preview with Neon branch + secrets | **NOT DONE** (by design this audit) | — |

---

## 3. Security vulnerabilities

### V-1 — CRITICAL: Enrollment treated as MFA verification

**File:** `src/lib/session.ts`

```ts
mfaVerified: twoFactorEnabled,
```

`twoFactorEnabled` means “user has enrolled TOTP,” **not** “this session completed a TOTP challenge.”

**Impact:**
- After MFA enroll mid-session, the same password-only session is treated as AAL2.
- `requireAdminFromRequest` and UI `aal` gates inherit the false AAL2 signal.
- Trust-device / cookie-cache paths can further diverge from “fresh step-up.”

**Required fix:** Persist a **session-scoped** flag (e.g. Better Auth `session.additionalFields.mfaVerified` set only after successful `verifyTotp` / backup-code verify; clear on password sign-in before 2FA). Sensitive ops must read that flag — never enrollment alone.

### V-2 — CRITICAL: Unauthenticated admin mutations (RLS regression)

These `createServerFn` handlers perform DB writes/reads with **no** `getSessionFromRequest` / role / MFA check (UI layout is not authz):

| Route module | Risk |
|--------------|------|
| `internal-admin.categories.tsx` | delete / upsert categories |
| `internal-admin.regions.tsx` | delete / upsert regions |
| `internal-admin.countries.tsx` | delete / upsert countries |
| `internal-admin.degree-levels.tsx` | delete / upsert |
| `internal-admin.fields-of-study.tsx` | delete / upsert |
| `internal-admin.organizations.tsx` | delete / upsert |
| `internal-admin.pages.tsx` | upsert pages |
| `internal-admin.redirects.tsx` | delete / upsert redirects |
| `internal-admin.ads.tsx` | delete / upsert ad slots |
| `internal-admin.partners.tsx` | delete / upsert partners |
| `internal-admin.index.tsx` | dashboard aggregate counts (info disclosure) |

Former RLS required `is_admin()` for these writes. **Staging Preview would expose this if deployed as-is.**

### V-3 — CRITICAL: Role-only gates without MFA on privileged handlers

Modules that call `assertAdmin()` (`isAdminRole` only) — including opportunities, blog, users, media, settings, subscribers, etc. — **do not** require `mfaVerified` / `can(..., aal2)`.

Former product requirement: sensitive admin ops at AAL2. Matrix in `permissions.ts` is correct but **mostly unused** by admin `createServerFn`s. Only a few HTTP routes use `requireAdminFromRequest` (e.g. SEO check-links, newsletter test-send).

### V-4 — HIGH: Public media library listing

`listMediaLibrary` in `src/lib/public-actions.ts` selects from `media` with **no** admin session check (former RLS: public read of media metadata was allowed in SQL — confirm product intent; signed R2 URLs in `url` may leak time-limited object access).

### V-5 — HIGH: Profile role lookup without auth

`getProfileRole` in `src/lib/auth-actions.ts` accepts arbitrary `userId` with no caller session check.

### V-6 — MEDIUM: Media delete orphan objects

`deleteMedia` deletes the DB row and does not call `deletePrivateObject`.

### V-7 — MEDIUM: Password change without MFA step-up

`/api/admin/change-password` requires admin session + `must_change_password` but not AAL2 (acceptable for forced first login; document as exception).

### V-8 — INFO: CI build placeholder secret

`auth.ts` falls back to a fixed placeholder when `BETTER_AUTH_SECRET` is short/missing so builds succeed. Staging/production **must** set a real ≥32-char secret or auth is unsafe.

---

## 4. Missing credentials

Presence checked by **name only** (values not printed):

| Variable | Local status | Needed for |
|----------|--------------|------------|
| `DATABASE_URL` | SET | Neon app + import |
| `BETTER_AUTH_SECRET` | SET | Auth |
| `BETTER_AUTH_URL` | SET | Auth base URL |
| `SUPABASE_URL` | SET | Export scripts only |
| `SUPABASE_SERVICE_ROLE_KEY` | **MISSING** | Export DB + storage |
| `SUPABASE_DB_URL` / direct Postgres URL | **MISSING** | Optional `pg_dump` |
| `R2_ACCOUNT_ID` | **MISSING** | Upload / sign / migrate |
| `R2_ACCESS_KEY_ID` | **MISSING** | R2 |
| `R2_SECRET_ACCESS_KEY` | **MISSING** | R2 |
| `R2_BUCKET` | **MISSING** (defaults in code) | R2 |
| `SITE_URL` / `NEXT_PUBLIC_SITE_URL` | SITE_URL **MISSING** locally | Canonical + Better Auth URL fallback |
| `CRON_SECRET` | **MISSING** | Cron Bearer |
| `RESEND_API_KEY` | **MISSING** | Newsletter (optional for auth/data migrate) |

**Do not put production secrets in git.** Configure them in Vercel Preview env when staging is approved.

---

## 5. Data migration readiness

### Schema coverage (33 tables)

From `db/migrations/001_app_schema.sql` (+ camelCase Better Auth overlay in `002`):

`user`, `session`, `account`, `verification`, `two_factor`, `profiles`, `categories`, `regions`, `countries`, `degree_levels`, `fields_of_study`, `organizations`, `opportunities`, `opportunity_levels`, `opportunity_fields`, `opportunity_countries`, `opportunity_faqs`, `blog_posts`, `pages`, `newsletter_subscribers`, `opportunity_submissions`, `media`, `bookmarks`, `reports`, `ad_slots`, `partners`, `site_settings`, `redirects`, `audit_logs`, `newsletters`, `contact_messages`, `events`, `mfa_recovery_codes`.

### Export (`export-supabase.mjs`)

- Covers 28 app tables including `profiles`, `bookmarks`, `mfa_recovery_codes`.
- **Does not export** Better Auth tables (N/A on Supabase) or `auth.users`.
- **Gap:** PostgREST `.select("*")` without pagination — Supabase default max rows (~1000) can **truncate** large tables silently.
- **Gap:** No `auth_users.json` exporter (Admin API / SQL dump must be supplied manually).

### Import (`import-to-neon.mjs`)

- FK-ish order for many content tables; upsert `ON CONFLICT (id)`.
- **Missing from import ORDER (exported but never imported):** `bookmarks`, `profiles`, `mfa_recovery_codes`.
- Profiles intended via `import-auth-users.mjs` only (OK if auth import always runs first with profiles JSON).
- Bookmarks / recovery codes: **orphaned from automated import**.
- **Idempotency:** content upserts are mostly idempotent; failures are logged per-row and skipped (partial import possible without hard fail).
- **Auth import bug risk:** `account` insert uses `randomUUID()` as `id` with `on conflict (id)` — re-runs create **duplicate credential accounts** for the same user instead of upserting by `userId`.

### Password / MFA

- bcrypt `$2a$` / `$2b$` / `$2y$` → stored on `account.password`; else `profiles.must_change_password = true`.
- Supabase TOTP factors **not** migrated (correct); mandatory re-enroll.
- Compatibility **unverified** against real hashes (no export).

### Integrity tooling

- No automated row-count reconciliation script (export `_summary.json` vs Neon `count(*)`).
- No FK orphan scan script.
- `verify-neon-crud.mjs` only smokes disposable category rows — not production data.

### Safety

- Scripts are read-only against Supabase (export/download) and write only to Neon / local `backups/` / R2 when credentials exist.
- **Do not point import at production Neon until staging branch verified.** Prefer a Neon **non-production branch** for first import.

**Data migration readiness: NOT READY.**

---

## 6. R2 readiness

| Item | Status |
|------|--------|
| Private put/get/delete helpers | Code ready |
| Credentials | Missing |
| Bucket private (no public ACL in code) | Assumed; confirm in Cloudflare dashboard |
| Signed URL TTL | 1 hour |
| MIME / size validation | jpeg/png/webp/gif/svg; 8MB |
| Ownership validation | Weak — upload path is random key; admin association via optional `uploaded_by` only if server path used |
| Client upload path | Broken / unsafe until wrapped in authenticated server fn |
| Object migration script | `r2-copy-from-backup.mjs` ready; needs export + creds |
| `media.url` strategy | Must store **object key** (or stable private URL) and mint signed URLs at read time — current code stores expiring signed URL |

### Safe media migration procedure (when credentials available)

1. Confirm R2 bucket is **private**; create API token with object read/write only on that bucket.
2. Set R2 env on a **local or Preview** environment only (not Production until cutover approval).
3. `node scripts/migrate/export-storage.mjs` → `backups/storage/opportunity-images/` + manifest.
4. Spot-check manifest count vs Supabase dashboard object count.
5. `node scripts/migrate/r2-copy-from-backup.mjs` (idempotent overwrite by key).
6. After DB import: remap `media.path` / opportunity `image` fields from Supabase public/signed URLs to **R2 keys**; keep `media.bucket = R2_BUCKET`.
7. Verify sample `signedGetUrl(key)` returns HTTP 200; confirm URL expires after TTL.
8. Do **not** delete Supabase Storage until post-cutover approval.

**R2 readiness: NOT READY** (creds + URL strategy + upload server path).

---

## 7. End-to-end test plan & results

### Plan (real DB + real flows — no mocks)

| ID | Flow | Pass criteria |
|----|------|---------------|
| E1 | Public home / opportunity list | Published only; draft hidden |
| E2 | Opportunity detail by slug | Content + image loads (signed URL or key refresh) |
| E3 | Account login / logout | Cookie set HttpOnly; refresh keeps session; logout clears |
| E4 | Admin login `/admin/login` | Non-admin rejected; admin proceeds |
| E5 | Forced password change | `must_change_password` gate |
| E6 | MFA enroll + TOTP verify | Cannot reach dashboard until verified |
| E7 | MFA negative | Wrong TOTP denied; enrollment ≠ access without verify |
| E8 | Dashboard | Counts load only for MFA-verified admin |
| E9 | Opportunity CRUD | Create / edit / delete persist in Neon |
| E10 | Users & roles | `canAssignRole` + super_admin rules; audit log row |
| E11 | Taxonomy CRUD | Authz required (after V-2 fix) |
| E12 | Image upload | Server fn + R2 object + media row; retrieve via signed URL |
| E13 | Image delete | DB + R2 object removed |
| E14 | Bookmarks | Own rows only |
| E15 | Session revocation | `signOut` invalidates; second tab unauthorized |
| E16 | Sensitive API | `requireAdminFromRequest` returns 401/403 without MFA |

### Results

| ID | Result |
|----|--------|
| E1–E16 | **NOT RUN** — blocked on authz fixes, user import, R2, and Preview env |

---

## 8. Remaining implementation work (before staging GO)

1. **Fix MFA session semantics (V-1)** — session-scoped verification flag; update `session.ts`, `use-auth.ts`, admin gates.
2. **Close unauthenticated admin mutations (V-2)** — shared `assertAdminMfa()` using `can()` / `requireAdminFromRequest` on every admin `createServerFn`.
3. **Enforce AAL2 on privileged handlers (V-3)** — replace role-only `assertAdmin`.
4. **Lock down `listMediaLibrary` / `getProfileRole` (V-4, V-5)** as product requires.
5. **Server-side image upload + R2 delete on media delete (V-6)**; stop storing hour-long signed URLs as canonical `media.url`.
6. **Migration scripts:** paginated export; `export-auth-users.mjs`; import `bookmarks` (+ optional recovery codes); fix account upsert idempotency; add `verify-counts.mjs` (export summary vs Neon).
7. **Neon branch:** import into non-production branch first; reconcile counts / FK orphans.
8. **Configure Preview env** (see §9) — still no Production cutover.
9. **Execute E1–E16** on Preview; attach evidence to this doc.
10. **MFA re-enroll** runbook for all staff after user import.

---

## 9. Staging / Vercel Preview environment variables

Configure on **Preview** only until cutover approval. Do **not** change Vercel Production.

### Required for Preview boot + auth + DB

| Name | Notes |
|------|--------|
| `DATABASE_URL` | Neon **staging/preview branch** connection string (preferred over `production` branch for first dry-run) |
| `BETTER_AUTH_SECRET` | ≥32 chars; unique from any placeholder |
| `BETTER_AUTH_URL` | Exact Preview origin (or custom staging host) |
| `NEXT_PUBLIC_SITE_URL` / `SITE_URL` | Same public origin as Preview |

### Required for media

| Name | Notes |
|------|--------|
| `R2_ACCOUNT_ID` | |
| `R2_ACCESS_KEY_ID` | |
| `R2_SECRET_ACCESS_KEY` | |
| `R2_BUCKET` | e.g. `opportunity-images` (private) |

### Required for export dry-run (local or CI secret store — not needed on Vercel if export is local)

| Name | Notes |
|------|--------|
| `SUPABASE_URL` | Read-only export |
| `SUPABASE_SERVICE_ROLE_KEY` | Export only; never ship to browser |

### Optional / feature

| Name | Notes |
|------|--------|
| `CRON_SECRET` | Cron routes |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` | Newsletters |
| `UPSTASH_*` / `REQUIRE_UPSTASH` | If rate-limit hard-required |
| `ADMIN_BASE_PATH` | Legacy secret path redirect only |
| `BOOTSTRAP_ADMIN_EMAIL` / `ALLOW_FIRST_USER_BOOTSTRAP` | Emergency bootstrap — keep false in shared Preview if possible |

---

## 10. Production cutover checklist (blocked until staging GO + explicit approval)

- [ ] All Critical/High items in §2–§3 closed and re-audited  
- [ ] Staging E1–E16 PASS with evidence  
- [ ] Neon production branch data reconciled (counts + spot IDs)  
- [ ] R2 objects migrated; sample signed reads OK  
- [ ] Vercel **Production** env set (Neon, Better Auth, R2) — **only after written approval**  
- [ ] Deploy Production; monitor `/api/health` + login + one admin write  
- [ ] Staff MFA re-enroll completed  
- [ ] Separate approval before disabling Supabase Auth/DB/Storage  

**Rollback:** Redeploy previous Vercel build + restore Supabase env; leave Neon/R2 intact.

---

## 11. RLS → server authorization map (summary)

| Former RLS pattern | Intended server equivalent | Status |
|--------------------|----------------------------|--------|
| Public read published opportunities/posts | Loaders with `published = true` | Present |
| Public read taxonomies / settings / redirects | Public loaders / open reads | Present (taxonomies) |
| Admin ALL on content/taxonomies | Session + admin role + MFA + `can()` | **Partial / missing** (V-2, V-3) |
| `auth.uid() = user_id` bookmarks | Filter by `session.userId` | Present |
| Anyone insert contact/reports/events | Public server inserts | Present |
| Admin-only audit/subscribers/users | `assertAdmin` without MFA | **Weak** |
| Storage admin-only upload | R2 via server + admin | **Broken client path** |
| `is_admin()` / `is_staff()` SQL | `profiles.role` + `isAdminRole` / `isStaffRole` | Present in code; inconsistently applied |

---

## 12. Verdict

### NO-GO — Not ready for staging

**Blockers (must clear before Vercel Preview with real secrets):**

1. MFA enrollment ≠ session verification (V-1)  
2. Unauthenticated admin write endpoints (V-2)  
3. Privileged handlers missing AAL2 enforcement (V-3)  
4. Missing `SUPABASE_SERVICE_ROLE_KEY` / no data or storage export  
5. Missing R2 credentials + unsafe signed-URL persistence / upload path  
6. E2E suite not executed  

**After fixes + Preview env + successful E1–E16:** re-run this audit and flip to **GO: Ready for staging** only.  

**Production readiness:** not claimed until production data, auth, and media are verified and you give explicit cutover approval.
