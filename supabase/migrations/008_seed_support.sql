-- FutureBridge — seed / verification support columns (additive)

alter table public.opportunities
  add column if not exists deadline_confidence text
    check (deadline_confidence in ('sourced','conflicting','estimated','rolling','unknown'))
    default 'unknown',
  add column if not exists deadline_note text,
  add column if not exists source_url text,
  add column if not exists official_url_is_placeholder boolean not null default false,
  add column if not exists application_fee_note text,
  add column if not exists needs_verification boolean not null default true,
  add column if not exists is_test_data boolean not null default false;

create index if not exists idx_opps_needs_verification
  on public.opportunities (needs_verification)
  where needs_verification;

create index if not exists idx_opps_test_data
  on public.opportunities (is_test_data)
  where is_test_data;

comment on column public.opportunities.deadline_confidence is
  'How the deadline was obtained: sourced | conflicting | estimated | rolling | unknown';
comment on column public.opportunities.is_test_data is
  'True for seed/import test rows; safe to delete via seed:remove';
