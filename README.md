# FutureBridge

Professional global opportunities platform (scholarships, fellowships, grants, internships, and more) built with **TanStack Start + Vite + Supabase**.

Live deploy target: [opportunityhub-iota.vercel.app](https://opportunityhub-iota.vercel.app)

## Stack

- React 19 + TanStack Start / Router + Vite 8 + Nitro
- Tailwind CSS 4
- Supabase Auth, Postgres, Storage, RLS
- Resend (newsletter sends)
- Vercel Cron (`/api/cron/publish`)

## Quick start

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:3000`.

## Environment variables

See [`.env.example`](.env.example). Required for local/prod:

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_PUBLISHABLE_KEY` | Anon/publishable key |
| `NEXT_PUBLIC_SITE_URL` / `SITE_URL` | Canonical origin (no trailing slash) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only (cron, import script) |
| `RESEND_API_KEY` | Newsletter sending |
| `RESEND_FROM_EMAIL` | Verified Resend from address |
| `CRON_SECRET` | Protects `/api/cron/publish` |

Vercel: add the same keys for Production + Preview. Prefer mirroring `NEXT_PUBLIC_*` and server aliases.

## Database migrations (additive — no wipe)

Run in Supabase SQL editor **in order** on a new project:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_opportunity_submissions.sql`
3. `supabase/migrations/003_newsletter_unsubscribe.sql`
4. `supabase/migrations/004_admin_subscriber_delete.sql`
5. `supabase/migrations/005_futurebridge_platform.sql` — taxonomies, bookmarks, reports, richer opportunities
6. `supabase/migrations/006_phase5_ops.sql` — ads, partners, settings, redirects, audit, newsletters, contact
7. `supabase/migrations/007_orgs_pages.sql` — organizations + CMS pages

If core tables already exist, skip `001` and apply only the missing later files.

## First super admin

1. Sign up at `/auth`
2. Promote in SQL:

```sql
update public.profiles
set role = 'super_admin'
where email = 'your@email.com';
```

Roles: `super_admin`, `admin`, `editor`, `author`, `user`. Admin UI requires `admin` or `super_admin`.

## Scripts

```bash
npm run dev          # local app
npm run build        # production build
npm run preview      # preview .output
npm run lint         # eslint
npm run test         # unit tests (vitest)
npm run test:e2e     # Playwright smoke (starts dev server)
```

Import drafts from CSV/JSON:

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-opportunities.mjs ./data/opportunities.json
```

## Cron

Vercel cron (see `vercel.json`) hits `/api/cron/publish` daily at 08:00 UTC (Hobby-plan compatible).

- Publishes opportunities with `status=scheduled` and `scheduled_for <= now`
- Archives published non-rolling opportunities past their deadline
- Sends Resend campaigns for newsletters with `status=scheduled`
- Optionally drafts a weekly digest when `CRON_AUTO_DIGEST=1`

Authorize with header `Authorization: Bearer $CRON_SECRET` or `?secret=$CRON_SECRET`.

## Deploy (Vercel + Supabase)

1. Push `main` to GitHub (this repo uses `framework: "tanstack-start"`).
2. Ensure env vars are set in the Vercel project.
3. Apply migrations `005`/`006` if not already applied.
4. Confirm Storage bucket `opportunity-images` exists (created in early migrations).
5. Set `CRON_SECRET` and Resend keys before relying on newsletter/cron.

## Editorial workflow

1. Public submit → `/submit` → `opportunity_submissions`
2. Admin review → `/admin/submissions` → create draft
3. Edit/publish → `/admin/opportunities` (Tiptap, taxonomies, FAQs)
4. Reports → `/admin/reports`; media → `/admin/media`

## Security notes

- Public reads are RLS-scoped; admin writes require `is_admin()`
- Service role key never ships to the browser
- HTML from editors/ads is sanitized before render
- Security headers (CSP, frame deny, nosniff, referrer) applied in `src/server.ts`
- Client honeypot/cooldown on public forms — pair with edge rate limits in production

## Tests

- Unit: roles, deadline status, validators, HTML sanitize (`src/**/*.test.ts`)
- E2E smoke: home, opportunities, subscribe, submit, admin auth gate, robots/sitemap (`e2e/`)

```bash
npx playwright install chromium   # once
npm run test
npm run test:e2e
```

## Project map

- `src/routes` — public + admin + API routes (`/api/cron/publish`, `/api/og/$slug`, `/api/seo/check-links`, sitemap, robots, `feed.xml`)
- `src/components/site` — layout, cards, newsletter, ads, partners
- `src/lib` — content loaders, auth helpers, sanitize, cron, Resend
- `supabase/migrations` — additive SQL only
