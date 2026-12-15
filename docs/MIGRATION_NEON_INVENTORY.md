# Supabase → Neon migration inventory (Phase 0)

**Date:** 2026-12-16  
**Status:** Pre-cutover. Supabase production must remain untouched until explicit approval.

## Surfaces

| Surface | Current | Target |
|---------|---------|--------|
| Postgres | Supabase + RLS (`auth.uid()`) | Neon + server-side authz |
| Auth / MFA | Supabase Auth + localStorage JWT + TOTP AAL2 | Better Auth + HttpOnly cookies + TOTP |
| Storage | `opportunity-images` (private) | Cloudflare R2 + signed URLs |
| Realtime | Unused | N/A |

## Application tables (canonical)

profiles, categories, opportunities, blog_posts, newsletter_subscribers, opportunity_submissions, regions, countries, degree_levels, fields_of_study, opportunity_levels, opportunity_fields, opportunity_countries, opportunity_faqs, media, bookmarks, reports, organizations, pages, ad_slots, partners, site_settings, redirects, audit_logs, newsletters, contact_messages, events, mfa_recovery_codes

## Auth / RLS dependencies to replace

- `auth.users` FK on `profiles.id`, `mfa_recovery_codes.user_id`, bookmarks, etc.
- `auth.uid()` in policies and `is_admin()` / `is_staff()`
- Triggers: `handle_new_user` on `auth.users`
- Storage policies on `storage.objects`
- Client PostgREST (`.from()` / `.rpc()` / `.storage`)

## Local env status (names only)

Present: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ADMIN_BASE_PATH`, Vite aliases.  
**Missing for backup/export:** `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` (Neon), Better Auth secrets, R2 credentials.

## Rollback

1. Keep Vercel production env pointed at Supabase until cutover approval.
2. Neon + R2 run in parallel (preview/staging only).
3. On failure after cutover: redeploy previous Vercel build + restore Supabase env vars.
4. Never drop Supabase project/data as part of this migration.

## Backup commands (when service role + DB URL available)

```bash
# Postgres logical dump (requires direct DB URL from Supabase settings)
pg_dump "$SUPABASE_DB_URL" --format=custom --file=backups/supabase-$(date +%Y%m%d).dump

# App-table JSON export via service role
node scripts/migrate/export-supabase.mjs

# Storage objects
node scripts/migrate/export-storage.mjs
```

Store dumps outside git (`backups/` is gitignored).
