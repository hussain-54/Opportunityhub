# FutureBridge migration report — Supabase → Neon + Better Auth + R2

**Date:** 2026-12-16  
**Cutover:** NOT performed (awaits explicit approval)  
**Supabase production:** untouched

## A. Migration summary

### Removed
- `@supabase/supabase-js` dependency
- `src/integrations/supabase/*` (client, server, auth middleware, fetch, types)
- Supabase env smoke keys from CI
- Supabase connect-src CSP entries
- PostgREST browser queries across admin/public routes

### Introduced
- Neon project link (`.neon`, `neon.ts`) + `DATABASE_URL` / `DATABASE_URL_UNPOOLED`
- `@neondatabase/serverless` + `ws` for HTTP SQL and Pool
- Better Auth (`better-auth`) with email/password + TOTP two-factor plugin
- HttpOnly cookie sessions (`src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/routes/api.auth.$.ts`)
- Cloudflare R2 helpers (`src/lib/r2.ts`) + updated `uploadImage`
- Schema: `db/migrations/001_app_schema.sql`, `002_better_auth_camel.sql`
- Migration scripts under `scripts/migrate/`

### Auth changes
- Sessions: localStorage JWT → Better Auth HttpOnly cookies
- MFA: Supabase TOTP → Better Auth `twoFactor` plugin (re-enrollment required)
- Admin/API authz: cookie session + `profiles.role` + `can()` / AAL2-equivalent via `twoFactorEnabled`
- Password change API uses Better Auth + clears `profiles.must_change_password`

### Storage
- Code path ready for R2 (private objects + short-lived signed URLs)
- Object copy / R2 credentials still pending (see outstanding)

## B. Command results (actual)

| Command | Result |
|---------|--------|
| `neon login` | PASS — Auth complete (profile DEFAULT) |
| `neon init -y --org-id … --project-id damp-water-55901110 --branch production --services postgres` | PASS — linked futurebridge; pulled 5 env vars |
| `neon deploy` | PASS — production branch already matches policy |
| Schema apply (`001` + `002`) | PASS — 33 public tables; PostgreSQL 18.7 |
| Neon CRUD smoke | PASS — INSERT/SELECT/UPDATE/DELETE on disposable category |
| `npm install` (deps) | PASS |
| `npx tsc --noEmit` | PASS |
| `npm run lint -- --quiet` | PASS |
| `npm test` | PASS — 45 tests |
| `npm run build` | PASS — `.output/` produced (exit 0) |
| `npm audit --omit=dev --audit-level=high` | PASS — 0 high+ (1 low minimatch reported) |

## C. Verification table

| Verification | Result |
|---|---|
| Neon CLI initialized | PASS |
| Neon deployment | PASS |
| PostgreSQL connection | PASS |
| Schema migration | PASS |
| Authentication (code wired) | PASS (code); data import PENDING |
| Admin authentication | PASS (code); MFA re-enroll PENDING after user import |
| Database CRUD | PASS |
| TypeScript | PASS |
| Lint | PASS |
| Production build | PASS |
| End-to-end browser flows | PENDING (needs seed users + R2 + local/preview server) |
| Supabase dependency removal | PASS (`src` + `package.json` clean) |
| Production data migration | PENDING (no `SUPABASE_SERVICE_ROLE_KEY` in local env) |
| R2 media migration | PENDING (no R2 credentials) |
| Production cutover / Vercel | NOT DONE (by design) |

## D. Outstanding issues / next manual steps

1. Provide `SUPABASE_SERVICE_ROLE_KEY` (and preferably direct DB URL) → run:
   - `node scripts/migrate/export-supabase.mjs`
   - export `auth.users` → `backups/supabase-export/auth_users.json`
   - `node scripts/migrate/export-storage.mjs`
   - `node scripts/migrate/import-auth-users.mjs`
   - `node scripts/migrate/import-to-neon.mjs`
2. Configure Cloudflare R2 env → `node scripts/migrate/r2-copy-from-backup.mjs`
3. Set Vercel production secrets: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, R2 keys (only when approved)
4. Admins must re-enroll TOTP after cutover
5. If password hashes are not bcrypt-compatible, users get `must_change_password`
6. Do **not** disable Supabase until post-cutover verification

## Rollback

Keep current Vercel + Supabase env as primary until you approve cutover. Neon schema/data and R2 (once filled) remain parallel artifacts.
