# Disaster recovery

## Targets

- **RPO:** ≤ 24h on free/Hobby; ≤ 1h with PITR (paid Supabase).
- **RTO:** ≤ 4h for core read site; ≤ 8h for admin console restore.

## Backups

- Prefer Supabase automated backups / PITR on a paid plan.
- Free plan: nightly encrypted `pg_dump` to a private bucket (GitHub Actions) — keep 30 days; also back up Storage objects.

## Restore drill

1. Create a staging Supabase project.
2. Restore latest backup.
3. Point a Vercel preview at staging env.
4. Verify login, listings, and admin secret path.
5. Record date and result in this file.

Last drill: _not yet run — schedule before next major release_.
