-- FutureBridge — safe first super_admin bootstrap + role immutability
-- Email match is exact lower(trim(email)); no Gmail alias/dot normalization.
-- BOOTSTRAP_ADMIN_EMAIL is stored in site_settings (from env at setup), never hardcoded here.

-- Advisory lock key for bootstrap (fixed)
-- 9100202501

create or replace function public.bootstrap_admin_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select nullif(lower(trim(value #>> '{}')), '')
  from public.site_settings
  where key = 'bootstrap_admin_email'
  limit 1;
$$;

create or replace function public.bootstrap_done()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.site_settings
    where key = 'bootstrap_done' and (value = 'true'::jsonb or value = 'true')
  );
$$;

create or replace function public.allow_first_user_bootstrap()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select (value #>> '{}') = 'true'
      from public.site_settings
      where key = 'allow_first_user_bootstrap'
      limit 1
    ),
    false
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role := 'user'::public.user_role;
  v_email text := lower(trim(coalesce(new.email, '')));
  v_boot_email text;
  v_has_admin boolean;
begin
  perform pg_advisory_xact_lock(9100202501);

  if not public.bootstrap_done() then
    select exists (
      select 1 from public.profiles
      where role in ('super_admin'::public.user_role, 'admin'::public.user_role)
    ) into v_has_admin;

    if not v_has_admin then
      v_boot_email := public.bootstrap_admin_email();

      -- Exact case-insensitive match only; require confirmed email
      if v_boot_email is not null
         and v_email = v_boot_email
         and new.email_confirmed_at is not null then
        v_role := 'super_admin'::public.user_role;
      elsif v_boot_email is null
            and public.allow_first_user_bootstrap()
            and new.email_confirmed_at is not null then
        -- Explicit opt-in only (default false via site_settings / app)
        v_role := 'super_admin'::public.user_role;
      end if;
    end if;
  end if;

  insert into public.profiles (id, email, role)
  values (new.id, new.email, v_role)
  on conflict (id) do nothing;

  if v_role = 'super_admin'::public.user_role then
    insert into public.site_settings (key, value, updated_at)
    values ('bootstrap_done', 'true'::jsonb, now())
    on conflict (key) do update
      set value = excluded.value, updated_at = now();

    insert into public.audit_logs (actor_id, action, entity, entity_id, diff)
    values (
      new.id,
      'bootstrap.super_admin_granted',
      'profile',
      new.id::text,
      jsonb_build_object('email', new.email)
    );
  end if;

  return new;
end;
$$;

-- Also run on email confirmation update (signup may insert unconfirmed first)
create or replace function public.handle_user_email_confirmed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(new.email, '')));
  v_boot_email text;
  v_has_admin boolean;
  v_current public.user_role;
begin
  if old.email_confirmed_at is not null then
    return new;
  end if;
  if new.email_confirmed_at is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(9100202501);

  if public.bootstrap_done() then
    return new;
  end if;

  select exists (
    select 1 from public.profiles
    where role in ('super_admin'::public.user_role, 'admin'::public.user_role)
      and id <> new.id
  ) into v_has_admin;
  if v_has_admin then
    return new;
  end if;

  v_boot_email := public.bootstrap_admin_email();
  if v_boot_email is null or v_email <> v_boot_email then
    return new;
  end if;

  select role into v_current from public.profiles where id = new.id;
  if v_current is null then
    insert into public.profiles (id, email, role)
    values (new.id, new.email, 'super_admin'::public.user_role)
    on conflict (id) do update set role = 'super_admin'::public.user_role;
  else
    update public.profiles
    set role = 'super_admin'::public.user_role
    where id = new.id;
  end if;

  insert into public.site_settings (key, value, updated_at)
  values ('bootstrap_done', 'true'::jsonb, now())
  on conflict (key) do update
    set value = excluded.value, updated_at = now();

  insert into public.audit_logs (actor_id, action, entity, entity_id, diff)
  values (
    new.id,
    'bootstrap.super_admin_granted',
    'profile',
    new.id::text,
    jsonb_build_object('email', new.email, 'via', 'email_confirmed')
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_email_confirmed on auth.users;
create trigger on_auth_user_email_confirmed
  after update of email_confirmed_at on auth.users
  for each row
  execute function public.handle_user_email_confirmed();

-- Default: first-user bootstrap disabled
insert into public.site_settings (key, value, updated_at)
values ('allow_first_user_bootstrap', '"false"'::jsonb, now())
on conflict (key) do nothing;

-- Role column protection
create or replace function public.enforce_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := coalesce(auth.jwt() ->> 'role', '');
  actor_is_super boolean;
  remaining_super int;
begin
  if new.role is not distinct from old.role then
    return new;
  end if;

  -- service_role may change roles
  if jwt_role = 'service_role' then
    null;
  else
    select exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'super_admin'::public.user_role
    ) into actor_is_super;
    if not actor_is_super then
      raise exception 'role changes require super_admin or service_role';
    end if;
  end if;

  -- Never demote/remove the last super_admin
  if old.role = 'super_admin'::public.user_role
     and new.role is distinct from 'super_admin'::public.user_role then
    select count(*) into remaining_super
    from public.profiles
    where role = 'super_admin'::public.user_role and id <> old.id;
    if remaining_super < 1 then
      raise exception 'cannot demote the last super_admin';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_profile_role_change on public.profiles;
create trigger trg_enforce_profile_role_change
  before update of role on public.profiles
  for each row
  execute function public.enforce_profile_role_change();

create or replace function public.enforce_last_super_admin_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  remaining_super int;
begin
  if old.role = 'super_admin'::public.user_role then
    select count(*) into remaining_super
    from public.profiles
    where role = 'super_admin'::public.user_role and id <> old.id;
    if remaining_super < 1 then
      raise exception 'cannot delete the last super_admin';
    end if;
  end if;
  return old;
end;
$$;

drop trigger if exists trg_enforce_last_super_admin_delete on public.profiles;
create trigger trg_enforce_last_super_admin_delete
  before delete on public.profiles
  for each row
  execute function public.enforce_last_super_admin_delete();

-- Tighten profile self-update: users cannot change role via RLS
drop policy if exists "Users update own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;

create policy "Users update own profile safe fields"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- Append-only audit_logs: block update/delete
create or replace function public.deny_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs is append-only';
end;
$$;

drop trigger if exists trg_audit_logs_no_update on public.audit_logs;
create trigger trg_audit_logs_no_update
  before update on public.audit_logs
  for each row execute function public.deny_audit_mutation();

drop trigger if exists trg_audit_logs_no_delete on public.audit_logs;
create trigger trg_audit_logs_no_delete
  before delete on public.audit_logs
  for each row execute function public.deny_audit_mutation();

comment on function public.handle_new_user() is
  'Creates profile; grants super_admin once when confirmed email exactly matches bootstrap_admin_email setting';
