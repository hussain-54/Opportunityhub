-- FutureBridge Neon schema (consolidated from supabase/migrations 001–010)
-- No auth.users / storage.* / RLS. Authorization is enforced in the app layer.
-- Better Auth tables are in 002_better_auth.sql; profiles.id references "user"(id).

create extension if not exists "pgcrypto";
create extension if not exists pg_trgm;

do $$ begin
  create type public.user_role as enum ('super_admin', 'admin', 'editor', 'author', 'user');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.content_status as enum ('draft', 'in_review', 'scheduled', 'published', 'archived');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.funding_type as enum (
    'fully_funded', 'partially_funded', 'paid', 'free', 'self_funded', 'unspecified'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.newsletter_status as enum ('draft', 'scheduled', 'sending', 'sent', 'failed');
exception when duplicate_object then null;
end $$;

-- Better Auth core tables (text ids; we preserve Supabase UUIDs as text)
create table if not exists public."user" (
  id text primary key,
  name text not null,
  email text not null unique,
  email_verified boolean not null default false,
  image text,
  two_factor_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.session (
  id text primary key,
  expires_at timestamptz not null,
  token text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ip_address text,
  user_agent text,
  user_id text not null references public."user"(id) on delete cascade
);

create index if not exists session_user_id_idx on public.session (user_id);

create table if not exists public.account (
  id text primary key,
  account_id text not null,
  provider_id text not null,
  user_id text not null references public."user"(id) on delete cascade,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  password text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists account_user_id_idx on public.account (user_id);

create table if not exists public.verification (
  id text primary key,
  identifier text not null,
  value text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists verification_identifier_idx on public.verification (identifier);

create table if not exists public.two_factor (
  id text primary key,
  secret text not null,
  backup_codes text not null,
  user_id text not null references public."user"(id) on delete cascade,
  verified boolean default true,
  failed_verification_count integer default 0,
  locked_until timestamptz
);

create index if not exists two_factor_user_id_idx on public.two_factor (user_id);

-- App profiles (1:1 with Better Auth user; id = user.id)
create table if not exists public.profiles (
  id text primary key references public."user"(id) on delete cascade,
  email text,
  role public.user_role not null default 'user',
  full_name text,
  avatar_url text,
  bio text,
  country_id uuid,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  icon text not null default 'Sparkles',
  blurb text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.regions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.countries (
  id uuid primary key default gen_random_uuid(),
  region_id uuid references public.regions (id) on delete set null,
  name text not null,
  slug text not null unique,
  iso2 char(2) not null unique,
  created_at timestamptz not null default now()
);

alter table public.profiles
  drop constraint if exists profiles_country_id_fkey;
alter table public.profiles
  add constraint profiles_country_id_fkey
  foreign key (country_id) references public.countries (id) on delete set null;

create table if not exists public.degree_levels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.fields_of_study (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo_url text,
  website_url text,
  description text,
  country text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text not null default '',
  image text not null default '',
  category_slug text not null references public.categories (slug) on update cascade,
  country text not null default '',
  deadline date,
  funding text not null default '',
  funding_amount text,
  organizer text not null default '',
  eligibility text[] not null default '{}',
  benefits text[] not null default '{}',
  documents text[] not null default '{}',
  process text[] not null default '{}',
  overview text[] not null default '{}',
  official_url text not null default '',
  featured boolean not null default false,
  trending boolean not null default false,
  published boolean not null default false,
  published_at timestamptz,
  reading_minutes int not null default 5,
  host_country_id uuid references public.countries (id) on delete set null,
  funding_type public.funding_type not null default 'unspecified',
  funding_details text,
  deadline_is_rolling boolean not null default false,
  start_date date,
  application_url text,
  eligibility_summary text,
  content_html text,
  cover_image_alt text,
  is_verified boolean not null default false,
  verified_at timestamptz,
  status public.content_status not null default 'draft',
  scheduled_for timestamptz,
  expires_at timestamptz,
  author_id text references public.profiles (id) on delete set null,
  view_count bigint not null default 0,
  save_count bigint not null default 0,
  seo_title text,
  seo_description text,
  og_image_url text,
  organization_id uuid references public.organizations (id) on delete set null,
  deadline_confidence text default 'unknown'
    check (deadline_confidence in ('sourced','conflicting','estimated','rolling','unknown')),
  deadline_note text,
  source_url text,
  official_url_is_placeholder boolean not null default false,
  application_fee_note text,
  needs_verification boolean not null default true,
  is_test_data boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists opportunities_status_idx on public.opportunities (status);
create index if not exists opportunities_funding_type_idx on public.opportunities (funding_type);
create index if not exists opportunities_deadline_idx on public.opportunities (deadline);
create index if not exists opportunities_title_trgm_idx on public.opportunities using gin (title gin_trgm_ops);

create table if not exists public.opportunity_levels (
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  level_id uuid not null references public.degree_levels (id) on delete cascade,
  primary key (opportunity_id, level_id)
);

create table if not exists public.opportunity_fields (
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  field_id uuid not null references public.fields_of_study (id) on delete cascade,
  primary key (opportunity_id, field_id)
);

create table if not exists public.opportunity_countries (
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  country_id uuid not null references public.countries (id) on delete cascade,
  primary key (opportunity_id, country_id)
);

create table if not exists public.opportunity_faqs (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text not null default '',
  body text[] not null default '{}',
  author text not null default 'FutureBridge Editors',
  category text not null default 'Editorial',
  image text not null default '',
  published boolean not null default false,
  published_at timestamptz,
  reading_minutes int not null default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  content_html text not null default '',
  status public.content_status not null default 'published',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  first_name text,
  source text not null default 'site',
  created_at timestamptz not null default now()
);

create table if not exists public.opportunity_submissions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organization text not null,
  category_slug text,
  country text,
  deadline date,
  funding text,
  official_url text,
  summary text not null,
  submitter_email text not null,
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'rejected', 'approved')),
  created_at timestamptz not null default now()
);

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  bucket text not null default 'opportunity-images',
  path text not null,
  url text not null,
  alt_text text,
  mime_type text,
  size_bytes bigint,
  width int,
  height int,
  uploaded_by text references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.bookmarks (
  user_id text not null references public.profiles (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid references public.opportunities (id) on delete cascade,
  reporter_id text references public.profiles (id) on delete set null,
  reporter_email text,
  reason text not null,
  details text,
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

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
  actor_id text references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  diff jsonb,
  created_at timestamptz not null default now()
);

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
  created_by text references public.profiles (id) on delete set null,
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

create table if not exists public.mfa_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public."user"(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.unsubscribe_newsletter(p_email text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text := lower(trim(p_email));
begin
  if normalized is null or normalized = '' or position('@' in normalized) = 0 then
    return false;
  end if;
  delete from public.newsletter_subscribers where lower(email) = normalized;
  return found;
end;
$$;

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

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Taxonomy seeds
insert into public.regions (name, slug, sort_order) values
  ('Global', 'global', 0),
  ('Africa', 'africa', 10),
  ('Asia', 'asia', 20),
  ('Europe', 'europe', 30),
  ('Middle East', 'middle-east', 40),
  ('North America', 'north-america', 50),
  ('Latin America', 'latin-america', 60),
  ('Oceania', 'oceania', 70)
on conflict (slug) do nothing;

insert into public.degree_levels (name, slug, sort_order) values
  ('High school', 'high-school', 10),
  ('Bachelor', 'bachelor', 20),
  ('Master', 'master', 30),
  ('PhD', 'phd', 40),
  ('Postdoc', 'postdoc', 50),
  ('Professional', 'professional', 60),
  ('Any level', 'any', 70)
on conflict (slug) do nothing;

insert into public.fields_of_study (name, slug) values
  ('Computer Science', 'computer-science'),
  ('Engineering', 'engineering'),
  ('Business', 'business'),
  ('Public Policy', 'public-policy'),
  ('Health Sciences', 'health-sciences'),
  ('Education', 'education'),
  ('Arts & Humanities', 'arts-humanities'),
  ('Social Sciences', 'social-sciences'),
  ('Environmental Studies', 'environmental-studies'),
  ('Law', 'law'),
  ('Agriculture', 'agriculture'),
  ('Media & Communications', 'media-communications'),
  ('Data Science', 'data-science'),
  ('Economics', 'economics'),
  ('International Relations', 'international-relations')
on conflict (slug) do nothing;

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

insert into public.pages (slug, title, content_html, status) values
  ('privacy', 'Privacy Policy', '', 'draft'),
  ('terms', 'Terms of Use', '', 'draft'),
  ('disclaimer', 'Disclaimer', '', 'draft'),
  ('cookies', 'Cookie Policy', '', 'draft')
on conflict (slug) do nothing;
