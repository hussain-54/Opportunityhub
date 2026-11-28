# FutureBridge setup

## 1. Environment

Copy `.env.example` to `.env` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-key
NEXT_PUBLIC_SITE_URL=https://opportunityhub-iota.vercel.app
```

Optional Phase 5+ keys: `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CRON_SECRET`.

Full reference: [README.md](./README.md) and [`.env.example`](./.env.example).

## 2. Database migrations (Supabase SQL editor)

Additive only — do **not** wipe existing data.

| File | When |
|------|------|
| `001_initial_schema.sql` | Empty project only |
| `002_opportunity_submissions.sql` | Required |
| `003_newsletter_unsubscribe.sql` | Required |
| `004_admin_subscriber_delete.sql` | Required |
| `005_futurebridge_platform.sql` | Phase 2+ taxonomies / bookmarks / reports |
| `006_phase5_ops.sql` | Phase 5 ads / partners / redirects / newsletters / contact |
| `007_orgs_pages.sql` | Organizations + CMS pages |

## 3. First admin

1. Sign up at `/auth`
2. In SQL editor:

```sql
update public.profiles set role = 'admin' where email = 'your@email.com';
-- or: set role = 'super_admin'
```

## 4. Local run

```bash
npm install
npm run dev
```

## 5. Editorial workflow

1. Public users submit via `/submit` → `opportunity_submissions`
2. Admins review at `/admin/submissions`
3. Use **Create draft opportunity**, then edit/publish under `/admin/opportunities`

## 6. Newsletter + cron

- Visitors subscribe via site forms; leave at `/unsubscribe` (migration `003`)
- Compose campaigns in `/admin/newsletters` and schedule
- Vercel cron calls `/api/cron/publish` with `CRON_SECRET`

## 7. Tests

```bash
npm run test
npx playwright install chromium
npm run test:e2e
```
