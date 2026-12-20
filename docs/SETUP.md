# FutureBridge setup (security-critical)

## 0. Vercel deploy unblock (if Production fails in ~1s or before build logs)

Instant / pre-build failures usually mean project settings or install config, not a Vite compile error.

Official stack: **TanStack Start + Nitro** on Vercel Functions (Fluid compute). Vercel auto-detects this when Nitro is in `vite.config.ts`; this repo also pins the preset in `vercel.json`.

1. Open the failed deployment → read the overlay error (often “No Dockerfile”, framework mismatch, or install/`npm ci` lockfile errors).
2. **Settings → Build and Deployment → Framework Preset** → set **TanStack Start** (not Container / Other). Save.
3. **Node.js Version** → `22.x` (matches `package.json` `engines.node` and Nitro `nodejs22.x`).
4. Ensure there is **no** root `Dockerfile` / `Dockerfile.vercel` (self-host image lives at `deploy/Dockerfile.selfhost` only).
5. Confirm `vercel.json` has `"framework": "tanstack-start"`. Optional but recommended: `"installCommand": "npm ci"` and `"buildCommand": "npm run build"` (do **not** set a custom Output Directory — Nitro/Vercel own that).
6. Confirm only `package-lock.json` is the install source of truth (do not keep a stale `bun.lock` in the repo). Use **npm** only.
7. Set required env vars below, then **Redeploy**.

### Dashboard checklist (every environment)

| Setting | Required value |
|---------|----------------|
| Framework Preset | TanStack Start |
| Node.js Version | 22.x |
| Install Command | `npm ci` (or leave blank if `vercel.json` already sets it) |
| Build Command | `npm run build` (or leave blank if `vercel.json` already sets it) |
| Output Directory | **Leave empty** (Nitro / TanStack Start adapter) |
| Root Directory | repository root (not `deploy/`) |

## 1. Environment variables (never commit secrets)

Set these in the **Vercel project → Settings → Environment Variables**, and locally in **`.env.local`** only. Mirror Production values into Preview unless you intentionally use a separate Supabase project.

| Variable | Purpose | Required | Scope |
|----------|---------|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` or `VITE_SUPABASE_URL` / `SUPABASE_URL` | Supabase project URL (client + SSR) | **Required** | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable key | **Required** | Production, Preview, Development |
| `NEXT_PUBLIC_SITE_URL` or `VITE_SITE_URL` / `SITE_URL` | Canonical site origin (no trailing slash) | **Required** for SEO/canonicals | Production (Preview optional) |
| `ADMIN_BASE_PATH` | Secret admin URL segment (server-only; never `VITE_*`) | **Required** in production | Production, Preview, Development |
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted server ops (cron, MFA recovery, bootstrap sync) | **Required** for cron/admin ops | Production, Preview (server only) |
| `BOOTSTRAP_ADMIN_EMAIL` | First super_admin email match | Required until bootstrap done | Production, Preview, Development |
| `ALLOW_FIRST_USER_BOOTSTRAP` | Allow bootstrap grant (`false` after first admin) | Optional (default false) | Production, Preview, Development |
| `UPSTASH_REDIS_REST_URL` | Rate-limit Redis | Required when Redis enabled | Production (Preview recommended) |
| `UPSTASH_REDIS_REST_TOKEN` | Rate-limit Redis token | Required when Redis enabled | Production (Preview recommended) |
| `REQUIRE_UPSTASH` | Hard-fail without Redis when `true` | Optional | Production |
| `CRON_SECRET` | Auth for `/api/cron/publish` | **Required** for Vercel Cron | Production, Preview |
| `CRON_SECRET_PREVIOUS` | Grace previous cron secret | Optional | Production |
| `CRON_AUTO_DIGEST` | Auto weekly digest draft (`1` to enable) | Optional | Production |
| `RESEND_API_KEY` | Newsletter email send | Optional until newsletters live | Production |
| `RESEND_FROM_EMAIL` | From header for Resend | Optional until newsletters live | Production |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key | Optional | Production, Preview, Development |
| `TURNSTILE_SECRET_KEY` | Turnstile verify secret | Optional | Production, Preview, Development |

```env
ADMIN_BASE_PATH=<output of npm run admin:path:rotate>
BOOTSTRAP_ADMIN_EMAIL=you@example.com
ALLOW_FIRST_USER_BOOTSTRAP=false
SUPABASE_SERVICE_ROLE_KEY=...
# After Upstash is ready:
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
REQUIRE_UPSTASH=true
CRON_SECRET=...
```

Missing `ADMIN_BASE_PATH` in production **disables the private admin console** (probe paths still 404) but **does not** take down the public site. Check `GET /api/health` — look for `boot.adminBasePath` and `warnings` containing `missing_or_invalid_ADMIN_BASE_PATH`. Set `ADMIN_BASE_PATH` (via `npm run admin:path:rotate`) and redeploy to enable staff login. Missing Supabase URL/key yields empty public data / auth errors rather than silent mocks; health reports `ok: false` with `warnings: ["missing_supabase_public_env"]`.

After setting or changing env vars in Vercel, **Redeploy** (existing deployments keep the values they were built/started with).

## 2. Migrations

Apply additive SQL in order in the Supabase SQL editor (or CLI):

- `008_seed_support.sql` (if not already)
- `009_bootstrap_admin.sql`
- `010_mfa_recovery_codes.sql`

Then:

```bash
node scripts/sync-bootstrap-settings.mjs
```

## 3. First super admin

1. Temporarily enable email signups in Supabase Auth (or invite the bootstrap email).
2. Create the account with the **exact** bootstrap email (no `+` aliases, no Gmail dot variants).
3. Confirm the email (`email_confirmed_at` must be set).
4. Sign in at `https://<domain>/${ADMIN_BASE_PATH}/login`.
5. Complete TOTP MFA enrollment (recovery codes shown once).
6. **Turn off** “Allow new users to sign up” in Supabase Auth for production.

## 4. Lost super admin recovery

Run in Supabase SQL editor with a break-glass process; then insert an audit row manually:

```sql
-- Replace USER_UUID
update public.profiles
set role = 'super_admin'
where id = 'USER_UUID';

insert into public.audit_logs (actor_id, action, entity, entity_id, diff)
values (
  null,
  'recovery.super_admin_restored',
  'profile',
  'USER_UUID',
  '{"note":"manual SQL recovery"}'::jsonb
);
```

## 5. Rotate admin path

```bash
npm run admin:path:rotate
```

Update Vercel env, redeploy, update bookmarks.
