-- Phase 0: Base @umich.edu Auth + Bootstrap Admin Gate
-- Security design:
-- - RLS enabled on every public table
-- - Uses `TO authenticated` + `(select auth.uid())` (never deprecated `auth.role()`)
-- - Internal helper functions placed in non-exposed `private` schema with `SET search_path = ''`
-- - BEFORE UPDATE trigger prevents self-escalation of roles/permissions without recursive RLS

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

do $$ begin
  create type public.membership_status as enum (
    'umich_user',
    'electee',
    'active_member',
    'inactive_member',
    'alumni'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.allowed_emails (
  email text primary key check (email = lower(trim(email))),
  default_status public.membership_status not null default 'umich_user',
  grant_admin boolean not null default false,
  grant_advisor boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  email text unique not null check (email = lower(trim(email))),
  uniqname text,
  full_name text not null default '',
  avatar_url text,
  membership_status public.membership_status not null default 'umich_user',
  is_officer boolean not null default false,
  officer_title text,
  is_advisor boolean not null default false,
  is_admin boolean not null default false,
  can_create_events boolean not null default false,
  can_approve_any_attendance boolean not null default false,
  can_edit_content boolean not null default false,
  can_manage_members boolean not null default false,
  can_manage_elections boolean not null default false,
  can_manage_resumes boolean not null default false,
  open_to_contact boolean not null default false,
  profile_completed boolean not null default false,
  calendar_feed_token uuid unique not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_auth_user_id on public.profiles (auth_user_id);
create index if not exists idx_profiles_membership_status on public.profiles (membership_status);

-- Non-exposed helper for admin/advisor RLS checks (avoids recursion on public.profiles)
create or replace function private.is_admin_or_advisor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.auth_user_id = (select auth.uid())
      and (p.is_admin = true or p.is_advisor = true)
  );
$$;

revoke all on function private.is_admin_or_advisor() from public;
grant execute on function private.is_admin_or_advisor() to authenticated;

-- Trigger preventing non-admins from modifying privileged columns on their own profile
create or replace function private.guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Allow postgres/service_role or an authenticated admin/advisor
  if current_user in ('postgres', 'supabase_admin', 'service_role')
     or private.is_admin_or_advisor() then
    new.updated_at := now();
    return new;
  end if;

  if new.email is distinct from old.email
     or new.auth_user_id is distinct from old.auth_user_id
     or new.membership_status is distinct from old.membership_status
     or new.is_officer is distinct from old.is_officer
     or new.officer_title is distinct from old.officer_title
     or new.is_advisor is distinct from old.is_advisor
     or new.is_admin is distinct from old.is_admin
     or new.can_create_events is distinct from old.can_create_events
     or new.can_approve_any_attendance is distinct from old.can_approve_any_attendance
     or new.can_edit_content is distinct from old.can_edit_content
     or new.can_manage_members is distinct from old.can_manage_members
     or new.can_manage_elections is distinct from old.can_manage_elections
     or new.can_manage_resumes is distinct from old.can_manage_resumes then
    raise exception 'Insufficient permissions to modify privileged profile fields';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.guard_profile_privileged_columns() from public;

drop trigger if exists trg_guard_profile_privileged_columns on public.profiles;
create trigger trg_guard_profile_privileged_columns
  before update on public.profiles
  for each row
  execute function private.guard_profile_privileged_columns();

-- Authenticated-only RPC called during OAuth callback to enforce @umich.edu / allowlist & claim pre-seeded profile
create or replace function public.claim_my_profile()
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_name text;
  v_avatar text;
  v_allowed public.allowed_emails%rowtype;
  v_profile public.profiles%rowtype;
  v_uniqname text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select
    lower(trim(u.email)),
    coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''),
    u.raw_user_meta_data ->> 'avatar_url'
  into v_email, v_name, v_avatar
  from auth.users u
  where u.id = v_uid;

  if v_email is null then
    raise exception 'Email not available on account';
  end if;

  select * into v_allowed from public.allowed_emails where email = v_email;

  if right(v_email, 10) <> '@umich.edu'
     and v_allowed.email is null
     and not exists (select 1 from public.profiles where email = v_email) then
    raise exception 'EMAIL_NOT_ALLOWED';
  end if;

  if right(v_email, 10) = '@umich.edu' then
    v_uniqname := split_part(v_email, '@', 1);
  end if;

  update public.profiles
  set
    auth_user_id = v_uid,
    full_name = case when full_name = '' then v_name else full_name end,
    avatar_url = coalesce(avatar_url, v_avatar),
    uniqname = coalesce(uniqname, v_uniqname),
    is_admin = case when coalesce(v_allowed.grant_admin, false) then true else is_admin end,
    is_advisor = case when coalesce(v_allowed.grant_advisor, false) then true else is_advisor end,
    updated_at = now()
  where email = v_email
  returning * into v_profile;

  if v_profile.id is null then
    insert into public.profiles (
      auth_user_id,
      email,
      uniqname,
      full_name,
      avatar_url,
      membership_status,
      is_admin,
      is_advisor
    )
    values (
      v_uid,
      v_email,
      v_uniqname,
      v_name,
      v_avatar,
      coalesce(v_allowed.default_status, 'umich_user'),
      coalesce(v_allowed.grant_admin, false),
      coalesce(v_allowed.grant_advisor, false)
    )
    returning * into v_profile;
  end if;

  return v_profile;
end;
$$;

revoke all on function public.claim_my_profile() from public;
revoke all on function public.claim_my_profile() from anon;
grant execute on function public.claim_my_profile() to authenticated;

-- Enable Row-Level Security on all exposed tables
alter table public.allowed_emails enable row level security;
alter table public.profiles enable row level security;

-- RLS Policies: allowed_emails (Admin/Advisor only)
create policy "Admins and advisors can view allowed_emails"
  on public.allowed_emails for select
  to authenticated
  using (private.is_admin_or_advisor());

create policy "Admins and advisors can insert allowed_emails"
  on public.allowed_emails for insert
  to authenticated
  with check (private.is_admin_or_advisor());

create policy "Admins and advisors can update allowed_emails"
  on public.allowed_emails for update
  to authenticated
  using (private.is_admin_or_advisor())
  with check (private.is_admin_or_advisor());

create policy "Admins and advisors can delete allowed_emails"
  on public.allowed_emails for delete
  to authenticated
  using (private.is_admin_or_advisor());

-- RLS Policies: profiles (Phase 0 base: own row + Admin/Advisor; Phase 2 adds tiered directory)
create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = auth_user_id);

create policy "Admins and advisors can view all profiles"
  on public.profiles for select
  to authenticated
  using (private.is_admin_or_advisor());

create policy "Users can update safe fields on own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = auth_user_id)
  with check ((select auth.uid()) = auth_user_id);

create policy "Admins and advisors can insert profiles"
  on public.profiles for insert
  to authenticated
  with check (private.is_admin_or_advisor());

create policy "Admins and advisors can update any profile"
  on public.profiles for update
  to authenticated
  using (private.is_admin_or_advisor())
  with check (private.is_admin_or_advisor());

create policy "Admins and advisors can delete profiles"
  on public.profiles for delete
  to authenticated
  using (private.is_admin_or_advisor());

-- Seed initial bootstrap admin so project lead gets Admin access on first Google sign-in
insert into public.allowed_emails (email, default_status, grant_admin, notes)
values ('mcap@umich.edu', 'active_member', true, 'Initial Phase 0 bootstrap admin')
on conflict (email) do nothing;
