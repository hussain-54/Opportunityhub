-- MFA recovery codes (hashed only) + privileged session helpers

create table if not exists public.mfa_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mfa_recovery_codes_user_idx
  on public.mfa_recovery_codes (user_id)
  where used_at is null;

alter table public.mfa_recovery_codes enable row level security;

drop policy if exists "Users read own recovery codes meta" on public.mfa_recovery_codes;
-- No select of hashes to clients; service role / security definer only
drop policy if exists "No direct access recovery codes" on public.mfa_recovery_codes;
create policy "No direct client access recovery codes"
  on public.mfa_recovery_codes for all
  using (false) with check (false);

comment on table public.mfa_recovery_codes is
  'One-time MFA recovery codes; store SHA-256 hashes only; never return plaintext after creation';
