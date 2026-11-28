# Secret rotation

| Secret | Cadence | Notes |
|--------|---------|-------|
| Supabase service role + JWT | 90 days or on leak | Rotate in dashboard; update Vercel; redeploy |
| `CRON_SECRET` | 90 days | Support dual: `CRON_SECRET` + `CRON_SECRET_PREVIOUS` during overlap |
| Resend API key | 180 days | Revoke old after traffic moves |
| Upstash Redis token | 180 days | Rotate in Upstash; update Vercel |
| Turnstile secret | 180 days | Cloudflare dashboard |
| `ADMIN_BASE_PATH` | On suspicion / yearly | `npm run admin:path:rotate`; redeploy |

Never commit secrets. If a secret touched git history, rotate immediately and purge history only with an explicit ops decision.
