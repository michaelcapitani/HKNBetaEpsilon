-- Phase 2: Two-Layer Roles & Permissions, CSV Import, Electee Onboarding & Tiered Directory
-- Security design:
-- - RLS enabled on all public tables
-- - Uses `TO authenticated` + `(select auth.uid())`
-- - Internal helper functions placed in non-exposed `private` schema with `SET search_path = ''`
-- - Column-level directory privacy enforced server-side via `public.get_directory_members()` RPC
--   so `umich_user` never receives private contact info or bios over the wire, and `calendar_feed_token`
--   is never exposed in directory queries.

-- 1. Expand public.profiles with directory & onboarding metadata
alter table public.profiles
  add column if not exists major text,
  add column if not exists grad_term text,
  add column if not exists initiation_term text,
  add column if not exists bio text,
  add column if not exists interests text[] not null default '{}',
  add column if not exists linkedin_url text,
  add column if not exists github_url text,
  add column if not exists website_url text,
  add column if not exists officer_description text;

create index if not exists idx_profiles_initiation_term on public.profiles (initiation_term);
create index if not exists idx_profiles_open_to_contact on public.profiles (open_to_contact);
create index if not exists idx_profiles_is_officer on public.profiles (is_officer);

-- 2. Non-exposed private helper functions for role & permission checks
create or replace function private.is_admin()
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
      and p.is_admin = true
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

create or replace function private.can_manage_members()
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
      and (p.is_admin = true or p.can_manage_members = true)
  );
$$;

revoke all on function private.can_manage_members() from public;
grant execute on function private.can_manage_members() to authenticated;

create or replace function private.is_roster_viewer()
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
      and (
        p.is_admin = true
        or p.is_advisor = true
        or p.is_officer = true
        or p.can_manage_members = true
      )
  );
$$;

revoke all on function private.is_roster_viewer() from public;
grant execute on function private.is_roster_viewer() to authenticated;

create or replace function private.is_hkn_member()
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
      and (
        p.membership_status in ('electee', 'active_member', 'inactive_member', 'alumni')
        or p.is_admin = true
        or p.is_advisor = true
        or p.is_officer = true
      )
  );
$$;

revoke all on function private.is_hkn_member() from public;
grant execute on function private.is_hkn_member() to authenticated;

-- 3. Upgrade BEFORE UPDATE guard trigger on public.profiles
--    - Admin / Advisor (failsafe recovery) / service_role: full updates allowed
--    - can_manage_members (non-admin): may update membership_status, is_officer, officer_title,
--      officer_description, and profile metadata, but CANNOT escalate is_admin, is_advisor, or can_* flags
--    - Self (regular user): may only update safe profile fields
create or replace function private.guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role')
     or private.is_admin_or_advisor() then
    new.updated_at := now();
    return new;
  end if;

  if private.can_manage_members() then
    if new.email is distinct from old.email
       or new.auth_user_id is distinct from old.auth_user_id
       or new.is_advisor is distinct from old.is_advisor
       or new.is_admin is distinct from old.is_admin
       or new.can_create_events is distinct from old.can_create_events
       or new.can_approve_any_attendance is distinct from old.can_approve_any_attendance
       or new.can_edit_content is distinct from old.can_edit_content
       or new.can_manage_members is distinct from old.can_manage_members
       or new.can_manage_elections is distinct from old.can_manage_elections
       or new.can_manage_resumes is distinct from old.can_manage_resumes then
      raise exception 'Only Admins can modify Admin, Advisor, or granular permission flags';
    end if;

    new.updated_at := now();
    return new;
  end if;

  if new.email is distinct from old.email
     or new.auth_user_id is distinct from old.auth_user_id
     or new.membership_status is distinct from old.membership_status
     or new.is_officer is distinct from old.is_officer
     or new.officer_title is distinct from old.officer_title
     or new.officer_description is distinct from old.officer_description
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

-- 4. Additional RLS policies on public.profiles & public.allowed_emails for member managers & roster viewers
drop policy if exists "Roster viewers can view all profiles" on public.profiles;
create policy "Roster viewers can view all profiles"
  on public.profiles for select
  to authenticated
  using (private.is_roster_viewer());

drop policy if exists "Member managers can insert non-privileged profiles" on public.profiles;
create policy "Member managers can insert non-privileged profiles"
  on public.profiles for insert
  to authenticated
  with check (
    private.can_manage_members()
    and is_admin = false
    and is_advisor = false
    and can_create_events = false
    and can_approve_any_attendance = false
    and can_edit_content = false
    and can_manage_members = false
    and can_manage_elections = false
    and can_manage_resumes = false
  );

drop policy if exists "Member managers can update profiles" on public.profiles;
create policy "Member managers can update profiles"
  on public.profiles for update
  to authenticated
  using (private.can_manage_members())
  with check (private.can_manage_members());

drop policy if exists "Member managers can view allowed_emails" on public.allowed_emails;
create policy "Member managers can view allowed_emails"
  on public.allowed_emails for select
  to authenticated
  using (private.can_manage_members());

drop policy if exists "Member managers can insert non-privileged allowed_emails" on public.allowed_emails;
create policy "Member managers can insert non-privileged allowed_emails"
  on public.allowed_emails for insert
  to authenticated
  with check (
    private.can_manage_members()
    and grant_admin = false
    and grant_advisor = false
  );

-- 5. Electee self-request fallback queue
create table if not exists public.electee_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  email text not null check (email = lower(trim(email))),
  full_name text not null,
  major text,
  grad_term text,
  note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_electee_requests_one_pending_per_profile
  on public.electee_requests (profile_id)
  where status = 'pending';

create index if not exists idx_electee_requests_status
  on public.electee_requests (status, created_at desc);

alter table public.electee_requests enable row level security;

drop policy if exists "Users can view their own electee requests" on public.electee_requests;
create policy "Users can view their own electee requests"
  on public.electee_requests for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = electee_requests.profile_id
        and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can create their own pending electee request" on public.electee_requests;
create policy "Users can create their own pending electee request"
  on public.electee_requests for insert
  to authenticated
  with check (
    status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and exists (
      select 1
      from public.profiles p
      where p.id = electee_requests.profile_id
        and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "Roster viewers can view all electee requests" on public.electee_requests;
create policy "Roster viewers can view all electee requests"
  on public.electee_requests for select
  to authenticated
  using (private.is_roster_viewer());

drop policy if exists "Member managers can update electee requests" on public.electee_requests;
create policy "Member managers can update electee requests"
  on public.electee_requests for update
  to authenticated
  using (private.can_manage_members())
  with check (private.can_manage_members());

-- 6. Tiered, column-safe Member Directory RPC
--    Enforces exact visibility rules at the database boundary:
--    - Guests (anon): denied
--    - umich_user: Name + membership_status + officer badge ONLY (no email, bio, links, or contact info)
--    - HKN members (electee, active_member, inactive_member, alumni): full profile details, with
--      contact info (email, uniqname, linkedin, github, website) ONLY when open_to_contact = true or self
--    - Officers / Advisors / Admins / can_manage_members: full directory + contact info
create or replace function public.get_directory_members()
returns table (
  id uuid,
  full_name text,
  avatar_url text,
  membership_status public.membership_status,
  is_officer boolean,
  officer_title text,
  officer_description text,
  is_advisor boolean,
  major text,
  grad_term text,
  initiation_term text,
  bio text,
  interests text[],
  open_to_contact boolean,
  email text,
  uniqname text,
  linkedin_url text,
  github_url text,
  website_url text,
  is_self boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_roster boolean := false;
  v_is_hkn boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_is_roster := private.is_roster_viewer();
  v_is_hkn := private.is_hkn_member();

  return query
  select
    p.id,
    case
      when coalesce(trim(p.full_name), '') <> '' then p.full_name
      when p.uniqname is not null then p.uniqname
      else split_part(p.email, '@', 1)
    end as full_name,
    case when v_is_hkn or v_is_roster then p.avatar_url else null end as avatar_url,
    p.membership_status,
    p.is_officer,
    p.officer_title,
    case when v_is_hkn or v_is_roster then p.officer_description else null end as officer_description,
    p.is_advisor,
    case when v_is_hkn or v_is_roster then p.major else null end as major,
    case when v_is_hkn or v_is_roster then p.grad_term else null end as grad_term,
    case when v_is_hkn or v_is_roster then p.initiation_term else null end as initiation_term,
    case when v_is_hkn or v_is_roster then p.bio else null end as bio,
    case when v_is_hkn or v_is_roster then p.interests else '{}'::text[] end as interests,
    case when v_is_hkn or v_is_roster then p.open_to_contact else false end as open_to_contact,
    case
      when v_is_roster or (v_is_hkn and (p.open_to_contact = true or p.auth_user_id = v_uid))
        then p.email
      else null
    end as email,
    case
      when v_is_roster or (v_is_hkn and (p.open_to_contact = true or p.auth_user_id = v_uid))
        then p.uniqname
      else null
    end as uniqname,
    case
      when v_is_roster or (v_is_hkn and (p.open_to_contact = true or p.auth_user_id = v_uid))
        then p.linkedin_url
      else null
    end as linkedin_url,
    case
      when v_is_roster or (v_is_hkn and (p.open_to_contact = true or p.auth_user_id = v_uid))
        then p.github_url
      else null
    end as github_url,
    case
      when v_is_roster or (v_is_hkn and (p.open_to_contact = true or p.auth_user_id = v_uid))
        then p.website_url
      else null
    end as website_url,
    (p.auth_user_id = v_uid) as is_self
  from public.profiles p
  where p.membership_status <> 'umich_user'
     or p.is_officer = true
     or p.is_advisor = true
  order by
    p.is_officer desc,
    case p.membership_status
      when 'active_member' then 1
      when 'electee' then 2
      when 'alumni' then 3
      when 'inactive_member' then 4
      else 5
    end asc,
    lower(coalesce(nullif(trim(p.full_name), ''), p.email)) asc;
end;
$$;

revoke all on function public.get_directory_members() from public;
revoke all on function public.get_directory_members() from anon;
grant execute on function public.get_directory_members() to authenticated;

-- 7. Storage RLS: allow authenticated members to upload/update their own avatar under avatars/<auth_uid>/
drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );
