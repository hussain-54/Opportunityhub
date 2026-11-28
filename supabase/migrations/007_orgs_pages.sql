-- FutureBridge — organizations + CMS pages (additive)

create extension if not exists "pgcrypto";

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

create index if not exists organizations_name_idx on public.organizations (name);

alter table public.opportunities
  add column if not exists organization_id uuid references public.organizations (id) on delete set null;

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  content_html text not null default '',
  status public.content_status not null default 'published',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.organizations enable row level security;
alter table public.pages enable row level security;

drop policy if exists "Public read active organizations" on public.organizations;
create policy "Public read active organizations" on public.organizations for select
  using (is_active = true);
drop policy if exists "Admins manage organizations" on public.organizations;
create policy "Admins manage organizations" on public.organizations for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read published pages" on public.pages;
create policy "Public read published pages" on public.pages for select
  using (status = 'published'::public.content_status);
drop policy if exists "Admins manage pages" on public.pages;
create policy "Admins manage pages" on public.pages for all
  using (public.is_admin()) with check (public.is_admin());

insert into public.pages (slug, title, content_html, status) values
  ('privacy', 'Privacy Policy', '', 'draft'),
  ('terms', 'Terms of Use', '', 'draft'),
  ('disclaimer', 'Disclaimer', '', 'draft'),
  ('cookies', 'Cookie Policy', '', 'draft')
on conflict (slug) do nothing;
