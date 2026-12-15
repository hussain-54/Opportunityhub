-- Align Better Auth tables with default camelCase column names.

alter table if exists public.profiles drop constraint if exists profiles_id_fkey;
alter table if exists public.mfa_recovery_codes drop constraint if exists mfa_recovery_codes_user_id_fkey;

drop table if exists public.two_factor cascade;
drop table if exists public.verification cascade;
drop table if exists public.account cascade;
drop table if exists public.session cascade;
drop table if exists public."user" cascade;

create table public."user" (
  id text primary key,
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  "twoFactorEnabled" boolean default false,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public.session (
  id text primary key,
  "expiresAt" timestamptz not null,
  token text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references public."user"(id) on delete cascade
);

create index if not exists session_userId_idx on public.session ("userId");

create table public.account (
  id text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references public."user"(id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create index if not exists account_userId_idx on public.account ("userId");

create table public.verification (
  id text primary key,
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public.two_factor (
  id text primary key,
  secret text not null,
  "backupCodes" text not null,
  "userId" text not null references public."user"(id) on delete cascade
);

create index if not exists two_factor_userId_idx on public.two_factor ("userId");

alter table public.profiles
  add constraint profiles_id_fkey foreign key (id) references public."user"(id) on delete cascade;

alter table public.mfa_recovery_codes
  add constraint mfa_recovery_codes_user_id_fkey foreign key (user_id) references public."user"(id) on delete cascade;
