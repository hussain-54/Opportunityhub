-- FutureBridge Phase 2 — additive platform schema
-- Preserves existing opportunities / categories / subscribers / submissions data.
-- Restores profile-based is_admin() (overrides Lovable email hardcode if present).

create extension if not exists "pgcrypto";
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Enums (create only if missing)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Profiles: expand role + profile fields (keep existing rows)
-- ---------------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_role_check;

alter table public.profiles
  add column if not exists full_name text,
  add column if not exists avatar_url text,
  add column if not exists bio text,
  add column if not exists country_id uuid;

-- Migrate role text → user_role enum when still text
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'role'
      and udt_name = 'text'
  ) then
    alter table public.profiles
      alter column role drop default;

    alter table public.profiles
      alter column role type public.user_role
      using (
        case role
          when 'admin' then 'admin'::public.user_role
          when 'super_admin' then 'super_admin'::public.user_role
          when 'editor' then 'editor'::public.user_role
          when 'author' then 'author'::public.user_role
          else 'user'::public.user_role
        end
      );

    alter table public.profiles
      alter column role set default 'user'::public.user_role;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Auth helpers (profile-based; backward-compatible for role = admin)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('admin'::public.user_role, 'super_admin'::public.user_role)
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in (
        'admin'::public.user_role,
        'super_admin'::public.user_role,
        'editor'::public.user_role,
        'author'::public.user_role
      )
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'user'::public.user_role)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Taxonomy lookups
-- ---------------------------------------------------------------------------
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

-- profiles.country_id FK (after countries exists)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_country_id_fkey'
  ) then
    alter table public.profiles
      add constraint profiles_country_id_fkey
      foreign key (country_id) references public.countries (id) on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Opportunities: additive columns (keep country/funding/published text fields)
-- ---------------------------------------------------------------------------
alter table public.opportunities
  add column if not exists host_country_id uuid references public.countries (id) on delete set null,
  add column if not exists funding_type public.funding_type not null default 'unspecified',
  add column if not exists funding_details text,
  add column if not exists deadline_is_rolling boolean not null default false,
  add column if not exists start_date date,
  add column if not exists application_url text,
  add column if not exists eligibility_summary text,
  add column if not exists content_html text,
  add column if not exists cover_image_alt text,
  add column if not exists is_verified boolean not null default false,
  add column if not exists verified_at timestamptz,
  add column if not exists status public.content_status not null default 'draft',
  add column if not exists scheduled_for timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists author_id uuid references public.profiles (id) on delete set null,
  add column if not exists view_count bigint not null default 0,
  add column if not exists save_count bigint not null default 0,
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists og_image_url text;

-- Backfill status from existing published flag (once)
update public.opportunities
set status = case when published then 'published'::public.content_status else 'draft'::public.content_status end
where status = 'draft'::public.content_status
  and published = true;

create index if not exists opportunities_host_country_id_idx on public.opportunities (host_country_id);
create index if not exists opportunities_status_idx on public.opportunities (status);
create index if not exists opportunities_funding_type_idx on public.opportunities (funding_type);
create index if not exists opportunities_deadline_idx on public.opportunities (deadline);
create index if not exists opportunities_title_trgm_idx on public.opportunities using gin (title gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Junction / detail tables
-- ---------------------------------------------------------------------------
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
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid references public.opportunities (id) on delete cascade,
  reporter_id uuid references public.profiles (id) on delete set null,
  reporter_email text,
  reason text not null,
  details text,
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.regions enable row level security;
alter table public.countries enable row level security;
alter table public.degree_levels enable row level security;
alter table public.fields_of_study enable row level security;
alter table public.opportunity_levels enable row level security;
alter table public.opportunity_fields enable row level security;
alter table public.opportunity_countries enable row level security;
alter table public.opportunity_faqs enable row level security;
alter table public.media enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reports enable row level security;

-- Public read taxonomies
drop policy if exists "Public read regions" on public.regions;
create policy "Public read regions" on public.regions for select using (true);
drop policy if exists "Admins manage regions" on public.regions;
create policy "Admins manage regions" on public.regions for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read countries" on public.countries;
create policy "Public read countries" on public.countries for select using (true);
drop policy if exists "Admins manage countries" on public.countries;
create policy "Admins manage countries" on public.countries for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read degree_levels" on public.degree_levels;
create policy "Public read degree_levels" on public.degree_levels for select using (true);
drop policy if exists "Admins manage degree_levels" on public.degree_levels;
create policy "Admins manage degree_levels" on public.degree_levels for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read fields_of_study" on public.fields_of_study;
create policy "Public read fields_of_study" on public.fields_of_study for select using (true);
drop policy if exists "Admins manage fields_of_study" on public.fields_of_study;
create policy "Admins manage fields_of_study" on public.fields_of_study for all
  using (public.is_admin()) with check (public.is_admin());

-- Junction reads follow opportunity visibility
drop policy if exists "Public read opportunity_levels" on public.opportunity_levels;
create policy "Public read opportunity_levels" on public.opportunity_levels for select using (true);
drop policy if exists "Admins manage opportunity_levels" on public.opportunity_levels;
create policy "Admins manage opportunity_levels" on public.opportunity_levels for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read opportunity_fields" on public.opportunity_fields;
create policy "Public read opportunity_fields" on public.opportunity_fields for select using (true);
drop policy if exists "Admins manage opportunity_fields" on public.opportunity_fields;
create policy "Admins manage opportunity_fields" on public.opportunity_fields for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read opportunity_countries" on public.opportunity_countries;
create policy "Public read opportunity_countries" on public.opportunity_countries for select using (true);
drop policy if exists "Admins manage opportunity_countries" on public.opportunity_countries;
create policy "Admins manage opportunity_countries" on public.opportunity_countries for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read opportunity_faqs" on public.opportunity_faqs;
create policy "Public read opportunity_faqs" on public.opportunity_faqs for select using (true);
drop policy if exists "Admins manage opportunity_faqs" on public.opportunity_faqs;
create policy "Admins manage opportunity_faqs" on public.opportunity_faqs for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read media" on public.media;
create policy "Public read media" on public.media for select using (true);
drop policy if exists "Admins manage media" on public.media;
create policy "Admins manage media" on public.media for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Owners manage bookmarks" on public.bookmarks;
create policy "Owners manage bookmarks" on public.bookmarks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Admins read bookmarks" on public.bookmarks;
create policy "Admins read bookmarks" on public.bookmarks for select
  using (public.is_admin());

drop policy if exists "Anyone can create reports" on public.reports;
create policy "Anyone can create reports" on public.reports for insert
  with check (true);

drop policy if exists "Admins manage reports" on public.reports;
create policy "Admins manage reports" on public.reports for all
  using (public.is_admin())
  with check (public.is_admin());

-- Allow staff to update own profile display fields
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Admins update profiles" on public.profiles;
create policy "Admins update profiles" on public.profiles for update
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Seeds (idempotent via slug / iso2)
-- ---------------------------------------------------------------------------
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

insert into public.countries (name, slug, iso2, region_id)
select v.name, v.slug, v.iso2, r.id
from (values
  ('United States', 'united-states', 'US', 'north-america'),
  ('Canada', 'canada', 'CA', 'north-america'),
  ('United Kingdom', 'united-kingdom', 'GB', 'europe'),
  ('Germany', 'germany', 'DE', 'europe'),
  ('France', 'france', 'FR', 'europe'),
  ('Netherlands', 'netherlands', 'NL', 'europe'),
  ('Sweden', 'sweden', 'SE', 'europe'),
  ('Switzerland', 'switzerland', 'CH', 'europe'),
  ('United Arab Emirates', 'united-arab-emirates', 'AE', 'middle-east'),
  ('Saudi Arabia', 'saudi-arabia', 'SA', 'middle-east'),
  ('Qatar', 'qatar', 'QA', 'middle-east'),
  ('Pakistan', 'pakistan', 'PK', 'asia'),
  ('India', 'india', 'IN', 'asia'),
  ('China', 'china', 'CN', 'asia'),
  ('Japan', 'japan', 'JP', 'asia'),
  ('South Korea', 'south-korea', 'KR', 'asia'),
  ('Singapore', 'singapore', 'SG', 'asia'),
  ('Australia', 'australia', 'AU', 'oceania'),
  ('New Zealand', 'new-zealand', 'NZ', 'oceania'),
  ('Nigeria', 'nigeria', 'NG', 'africa'),
  ('Kenya', 'kenya', 'KE', 'africa'),
  ('South Africa', 'south-africa', 'ZA', 'africa'),
  ('Egypt', 'egypt', 'EG', 'africa'),
  ('Ghana', 'ghana', 'GH', 'africa'),
  ('Brazil', 'brazil', 'BR', 'latin-america'),
  ('Mexico', 'mexico', 'MX', 'latin-america'),
  ('Argentina', 'argentina', 'AR', 'latin-america'),
  ('Chile', 'chile', 'CL', 'latin-america'),
  ('Turkey', 'turkey', 'TR', 'europe'),
  ('Spain', 'spain', 'ES', 'europe'),
  ('Italy', 'italy', 'IT', 'europe'),
  ('Ireland', 'ireland', 'IE', 'europe'),
  ('Denmark', 'denmark', 'DK', 'europe'),
  ('Norway', 'norway', 'NO', 'europe'),
  ('Finland', 'finland', 'FI', 'europe'),
  ('Austria', 'austria', 'AT', 'europe'),
  ('Belgium', 'belgium', 'BE', 'europe'),
  ('Portugal', 'portugal', 'PT', 'europe'),
  ('Poland', 'poland', 'PL', 'europe'),
  ('Malaysia', 'malaysia', 'MY', 'asia'),
  ('Indonesia', 'indonesia', 'ID', 'asia'),
  ('Thailand', 'thailand', 'TH', 'asia'),
  ('Philippines', 'philippines', 'PH', 'asia'),
  ('Bangladesh', 'bangladesh', 'BD', 'asia'),
  ('Sri Lanka', 'sri-lanka', 'LK', 'asia'),
  ('Morocco', 'morocco', 'MA', 'africa'),
  ('Ethiopia', 'ethiopia', 'ET', 'africa'),
  ('Rwanda', 'rwanda', 'RW', 'africa'),
  ('Global / Multiple', 'global', 'XX', 'global')
) as v(name, slug, iso2, region_slug)
join public.regions r on r.slug = v.region_slug
on conflict (slug) do nothing;
