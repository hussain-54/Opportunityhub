# Seed import & platform test report

Date: 2026-11-29

## Passed (code)

- Migration `supabase/migrations/008_seed_support.sql` (deadline confidence, notes, placeholder URL, needs_verification, is_test_data + indexes)
- Types / `Opportunity` / `mapOpportunity` / OG fallback via `resolveImage(raw, slug)`
- Seed JSON at `scripts/data/futurebridge-seed-opportunities.json` (57 rows; confidence mix 13 sourced / 12 unknown / 14 estimated / 15 rolling / 3 conflicting)
- Scripts: `seed:import`, `seed:remove --confirm`, `seed:report` (+ shared `seed-lib.mjs` HTML/FAQ generator)
- Public UX: verification banners, deadline chips + confidence badges, deadlines page buckets, closed excluded by default, closing-soon excludes closed
- Admin: Needs verification view, Mark verified + audit log, dashboard counts (verified / needs verification / placeholder links)
- Playwright: `e2e/seed.spec.ts` (skips seed-dependent assertions until import succeeds)

## Blocked on hosted DB (manual)

1. Apply `008_seed_support.sql` in the Supabase SQL editor.
2. Set `SUPABASE_SERVICE_ROLE_KEY` in local `.env` (not present in this environment).
3. Run:

```bash
npm run seed:import
npm run seed:report
```

Expected report: ~57 published test rows; confidence mix as above; all `needs_verification=true`, `is_verified=false`.

## Spot-checks after import

- GovAI summer fellowship → Closed / Expired banner
- LYDF / Strathclyde (~30 Nov) → amber/red days-left chip
- Salzburg Global internship (1 Dec) → closing-soon / this-month bucket
- Verified-only browse filter → empty until an admin marks rows verified
- Sitemap includes a seed slug (e.g. `salzburg-global-internship-2027`)

## Open

- Fuzzy / typo search (e.g. “heidleberg”) not in schema — client substring filters only
- Lighthouse: manual only (no CI gate)
- Import/report could not be executed here without service-role credentials
