# Operations

## Cron

- Vercel Hobby: daily cron only (`0 8 * * *`) → `/api/cron/publish` with `Authorization: Bearer $CRON_SECRET`.
- Dual secret support: accept `CRON_SECRET` or `CRON_SECRET_PREVIOUS`.

## Firewall / edge

Document Vercel Firewall (or Cloudflare) rules:

- Block `/.env`, `/.git`, `/wp-login.php`, `/xmlrpc.php`
- Challenge suspicious ASNs as needed

## Health

- `GET /api/health` — public minimal ok/fail
- `GET /api/health/deep` — requires `CRON_SECRET`; checks DB (+ Redis when configured)

## Cost

Monthly review: Vercel, Supabase, Upstash, Resend, Sentry. Set spend alerts on each provider.

## Staging

Separate Supabase project + Vercel preview env. Never use production data in staging.
