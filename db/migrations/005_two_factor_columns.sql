-- Align twoFactor columns with Better Auth 1.7 plugin schema.
alter table if exists public."twoFactor"
  add column if not exists verified boolean default true;
alter table if exists public."twoFactor"
  add column if not exists "failedVerificationCount" integer default 0;
alter table if exists public."twoFactor"
  add column if not exists "lockedUntil" timestamptz;
