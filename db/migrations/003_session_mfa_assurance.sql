-- Session-scoped MFA assurance (AAL2-equivalent).
-- Better Auth twoFactor plugin does not expose a trustworthy per-session
-- "MFA completed" claim; we store assurance keyed by session.id only.
-- Rows are not writable from the client. CASCADE clears on logout/session delete.

create table if not exists public.session_mfa_assurance (
  session_id text primary key references public.session(id) on delete cascade,
  user_id text not null references public."user"(id) on delete cascade,
  method text not null check (method in ('totp', 'backup_code')),
  verified_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists session_mfa_assurance_user_id_idx
  on public.session_mfa_assurance (user_id);

create index if not exists session_mfa_assurance_expires_at_idx
  on public.session_mfa_assurance (expires_at);
