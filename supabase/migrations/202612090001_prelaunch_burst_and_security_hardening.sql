-- ============================================================================
-- Pre-Launch Burst, Concurrency & Security Hardening (Wave 1)
-- Additive, idempotent migration addressing:
--   1. profiles.can_manage_db_cafe privilege-escalation guard
--   2. Exact DROP POLICY cleanup for 3 legacy permissive policies
--   3. Atomic ON CONFLICT in qr_checkin_shift() & claim_my_profile()
--   4. Column-level anon SELECT grants on db_cafe_menu_items
--   5. (select auth.uid()) InitPlan wrapping in storage.objects policies
--   6. REVOKE EXECUTE FROM anon on rotate_my_calendar_token & cancel_shift_rsvp_with_promotion
--   7. Hot-path & FK indexes + duplicate index cleanup
-- ============================================================================

-- 1. Guard profiles.can_manage_db_cafe in trigger & insert policy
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
       or new.can_manage_resumes is distinct from old.can_manage_resumes
       or new.can_manage_db_cafe is distinct from old.can_manage_db_cafe then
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
     or new.can_manage_resumes is distinct from old.can_manage_resumes
     or new.can_manage_db_cafe is distinct from old.can_manage_db_cafe then
    raise exception 'Insufficient permissions to modify privileged profile fields';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.guard_profile_privileged_columns() from public;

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
    and can_manage_db_cafe = false
  );

-- 2. Drop legacy permissive policies left behind by mismatched names in 202612060001
drop policy if exists "HKN members can nominate during open nominations" on public.election_nominations;
drop policy if exists "Members can manage own requirement submission PDFs" on storage.objects;
drop policy if exists "Users can upload their own avatar" on storage.objects;
drop policy if exists "Users can update their own avatar" on storage.objects;

-- 3. Wrap auth.uid() with (select auth.uid()) in storage.objects policies for InitPlan caching
drop policy if exists "Members can manage own requirement submission files" on storage.objects;
create policy "Members can manage own requirement submission files"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'requirement_submissions'
    and private.is_hkn_member()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'requirement_submissions'
    and private.is_hkn_member()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can upload own avatar" on storage.objects;
create policy "Users can upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and (lower(right(name, 4)) in ('.jpg', '.png') or lower(right(name, 5)) in ('.jpeg', '.webp'))
  );

drop policy if exists "Users can update own avatar" on storage.objects;
create policy "Users can update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and (lower(right(name, 4)) in ('.jpg', '.png') or lower(right(name, 5)) in ('.jpeg', '.webp'))
  );

-- 4. Atomic qr_checkin_shift() (eliminates 23505 double-tap races during GM check-in)
create or replace function public.qr_checkin_shift(p_shift_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := private.current_profile_id();
  v_shift public.event_shifts%rowtype;
  v_secret public.event_shift_secrets%rowtype;
  v_event public.events%rowtype;
begin
  if v_profile_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_shift
  from public.event_shifts
  where id = p_shift_id;

  if v_shift.id is null then
    raise exception 'Shift not found';
  end if;

  select * into v_event
  from public.events
  where id = v_shift.event_id;

  if not v_event.is_published and not private.can_approve_event(v_event.id) then
    raise exception 'Event is not published';
  end if;

  if v_event.visibility = 'hkn_only' and not private.is_hkn_member() then
    raise exception 'This event is restricted to HKN members';
  end if;

  if not v_event.qr_checkin_enabled then
    raise exception 'QR check-in is disabled for this event';
  end if;

  select * into v_secret
  from public.event_shift_secrets
  where shift_id = p_shift_id;

  if v_secret.shift_id is null
     or upper(trim(coalesce(p_code, ''))) <> upper(v_secret.checkin_code) then
    raise exception 'Invalid check-in code';
  end if;

  insert into public.event_registrations (
    event_id,
    shift_id,
    profile_id,
    rsvp_status,
    attendance_status,
    is_walkin,
    notes
  )
  values (
    v_event.id,
    p_shift_id,
    v_profile_id,
    'registered',
    'pending',
    true,
    'Checked in via QR code'
  )
  on conflict (shift_id, profile_id)
  do update set
    rsvp_status = 'registered',
    notes = coalesce(nullif(trim(public.event_registrations.notes), ''), 'Checked in via QR code'),
    updated_at = now();

  return 'checked_in';
end;
$$;

revoke all on function public.qr_checkin_shift(uuid, text) from public, anon;
grant execute on function public.qr_checkin_shift(uuid, text) to authenticated;

-- 5. Atomic claim_my_profile() (eliminates 23505 races during concurrent OAuth callbacks)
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
  on conflict (email)
  do update set
    auth_user_id = v_uid,
    full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end,
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
    uniqname = coalesce(public.profiles.uniqname, excluded.uniqname),
    is_admin = case when coalesce(v_allowed.grant_admin, false) then true else public.profiles.is_admin end,
    is_advisor = case when coalesce(v_allowed.grant_advisor, false) then true else public.profiles.is_advisor end,
    updated_at = now()
  where public.profiles.auth_user_id is null
     or public.profiles.auth_user_id = v_uid
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Profile is already linked to a different account';
  end if;

  return v_profile;
end;
$$;

revoke all on function public.claim_my_profile() from public, anon;
grant execute on function public.claim_my_profile() to authenticated;

-- 6. Restrict anon column-level SELECT on db_cafe_menu_items (no member/cost/stock leakage)
revoke select on public.db_cafe_menu_items from anon;
grant select (
  id,
  name,
  category,
  price_cents,
  description,
  in_stock,
  is_active,
  sort_order,
  updated_at
) on public.db_cafe_menu_items to anon;

-- 7. Revoke anon EXECUTE on authenticated-only SECURITY DEFINER RPCs
revoke all on function public.rotate_my_calendar_token() from public, anon;
grant execute on function public.rotate_my_calendar_token() to authenticated;

revoke all on function public.cancel_shift_rsvp_with_promotion(uuid) from public, anon;
grant execute on function public.cancel_shift_rsvp_with_promotion(uuid) to authenticated;

-- 8. Hot-path & foreign-key indexes + duplicate index cleanup
create index if not exists idx_event_shifts_end_time on public.event_shifts (end_time);
create index if not exists idx_election_nominations_election_id on public.election_nominations (election_id);
create index if not exists idx_events_requirement_category_id on public.events (requirement_category_id);
create index if not exists idx_elections_semester_id on public.elections (semester_id);
create index if not exists idx_leadership_entries_semester_id on public.leadership_entries (semester_id);
create index if not exists idx_poll_ballots_option_id on public.poll_ballots (option_id);
create index if not exists idx_photocomp_rounds_semester_id on public.photocomp_rounds (semester_id);
create index if not exists idx_db_cafe_transactions_recorded_by on public.db_cafe_transactions (recorded_by);

drop index if exists public.idx_event_registrations_event_id;
drop index if exists public.idx_events_semester_id;
drop index if exists public.idx_profiles_auth_user_id;
drop index if exists public.idx_recruiter_links_token;
