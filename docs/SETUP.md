# FutureBridge setup (security-critical)

## 0. Vercel deploy unblock (if Production fails in ~1s)

Instant failures usually mean the build never started (project settings / invalid config), not a Vite compile error.

1. Open the failed deployment → read the overlay error (often “No Dockerfile” or framework mismatch).
2. **Settings → Build and Deployment → Framework Preset** → set **TanStack Start** (not Container / Other).
3. Ensure there is **no** root `Dockerfile` / `Dockerfile.vercel` (self-host image lives at `deploy/Dockerfile.selfhost` only).
4. Confirm `vercel.json` has `"framework": "tanstack-start"`.
5. Set required env vars below, then **Redeploy**.

## 0. Vercel deploy unblock (if Production fails in ~1s)

Instant failures usually mean the build never started (project settings / invalid config), not a Vite compile error.

1. Open the failed deployment → read the overlay error (often “No Dockerfile” or framework mismatch).
2. **Settings → Build and Deployment → Framework Preset** → set **TanStack Start** (not Container / Other).
3. Ensure there is **no** root `Dockerfile` / `Dockerfile.vercel` (self-host image lives at `deploy/Dockerfile.selfhost` only).
4. Confirm `vercel.json` has `"framework": "tanstack-start"`.
5. Set required env vars below, then **Redeploy**.

## 1. Environment (never commit secrets)

In **Vercel** and local **`.env.local`** only:

```env
ADMIN_BASE_PATH=<output of npm run admin:path:rotate>
BOOTSTRAP_ADMIN_EMAIL=hussaindurrani92@gmail.com
ALLOW_FIRST_USER_BOOTSTRAP=false
SUPABASE_SERVICE_ROLE_KEY=...
# After Upstash is ready:
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
REQUIRE_UPSTASH=true
```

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
