-- FutureBridge Phase 5 — ops: ads, partners, settings, redirects, audit, newsletters, contact
-- Additive only; does not drop or wipe existing data.

create extension if not exists "pgcrypto";

do $$ begin
  create type public.newsletter_status as enum ('draft', 'scheduled', 'sending', 'sent', 'failed');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.ad_slots (
  id uuid primary key default gen_random_uuid(),
  placement text not null,
  title text,
  image_url text,
  target_url text,
  html text,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  impressions bigint not null default 0,
  clicks bigint not null default 0,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ad_slots_placement_idx on public.ad_slots (placement, is_active);

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  website_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.redirects (
  id uuid primary key default gen_random_uuid(),
  from_path text not null unique,
  to_path text not null,
  status_code int not null default 301,
  created_at timestamptz not null default now(),
  constraint redirects_status_check check (status_code in (301, 302, 307, 308))
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  diff jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

create table if not exists public.newsletters (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  preview_text text,
  content_html text not null default '',
  status public.newsletter_status not null default 'draft',
  scheduled_for timestamptz,
  sent_at timestamptz,
  recipient_count int not null default 0,
  error_message text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text,
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id bigserial primary key,
  type text not null,
  entity text,
  entity_id uuid,
  query text,
  meta jsonb,
  created_at timestamptz not null default now()
);

create index if not exists events_type_created_idx on public.events (type, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.ad_slots enable row level security;
alter table public.partners enable row level security;
alter table public.site_settings enable row level security;
alter table public.redirects enable row level security;
alter table public.audit_logs enable row level security;
alter table public.newsletters enable row level security;
alter table public.contact_messages enable row level security;
alter table public.events enable row level security;

drop policy if exists "Public read active ads" on public.ad_slots;
create policy "Public read active ads" on public.ad_slots for select
  using (
    is_active = true
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now())
  );
drop policy if exists "Admins manage ads" on public.ad_slots;
create policy "Admins manage ads" on public.ad_slots for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read active partners" on public.partners;
create policy "Public read active partners" on public.partners for select
  using (is_active = true);
drop policy if exists "Admins manage partners" on public.partners;
create policy "Admins manage partners" on public.partners for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings" on public.site_settings for select using (true);
drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read redirects" on public.redirects;
create policy "Public read redirects" on public.redirects for select using (true);
drop policy if exists "Admins manage redirects" on public.redirects;
create policy "Admins manage redirects" on public.redirects for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs" on public.audit_logs for select
  using (public.is_admin());
drop policy if exists "Admins insert audit logs" on public.audit_logs;
create policy "Admins insert audit logs" on public.audit_logs for insert
  with check (public.is_admin());

drop policy if exists "Admins manage newsletters" on public.newsletters;
create policy "Admins manage newsletters" on public.newsletters for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Anyone can create contact messages" on public.contact_messages;
create policy "Anyone can create contact messages" on public.contact_messages for insert
  with check (true);
drop policy if exists "Admins manage contact messages" on public.contact_messages;
create policy "Admins manage contact messages" on public.contact_messages for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Anyone can insert events" on public.events;
create policy "Anyone can insert events" on public.events for insert with check (true);
drop policy if exists "Admins read events" on public.events;
create policy "Admins read events" on public.events for select using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Public ad counters (security definer; increments only)
-- ---------------------------------------------------------------------------
create or replace function public.track_ad(p_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind = 'impression' then
    update public.ad_slots set impressions = impressions + 1, updated_at = now() where id = p_id and is_active = true;
  elsif p_kind = 'click' then
    update public.ad_slots set clicks = clicks + 1, updated_at = now() where id = p_id and is_active = true;
  end if;
end;
$$;

grant execute on function public.track_ad(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Seeds
-- ---------------------------------------------------------------------------
insert into public.site_settings (key, value) values
  ('site', jsonb_build_object(
    'name', 'FutureBridge',
    'tagline', 'Global opportunities, verified and curated.',
    'contact_email', 'hello@futurebridge.app',
    'social', jsonb_build_object('twitter', '', 'linkedin', '', 'github', ''),
    'newsletter_from', 'FutureBridge <briefing@futurebridge.app>',
    'maintenance_mode', false,
    'robots_extra', ''
  )),
  ('seo', jsonb_build_object(
    'default_title_template', '%s · FutureBridge',
    'default_description', 'Discover verified scholarships, fellowships, grants, and global opportunities.',
    'json_ld_enabled', true
  ))
on conflict (key) do nothing;
