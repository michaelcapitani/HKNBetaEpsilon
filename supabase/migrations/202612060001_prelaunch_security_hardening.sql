-- Pre-Launch Security, Privacy & Performance Hardening
-- 1. Enforce position_id <-> election_id integrity on election_nominations INSERT
-- 2. Enforce shift_id <-> event_id integrity on event_registrations via trigger
-- 3. Enforce voting_enabled and Active Member / Officer / Advisor / Admin eligibility in cast_secret_ballot()
-- 4. Lock profiles.electee_level after profile_completed = true (unless member manager/admin)
-- 5. Require private.is_hkn_member() on requirement_submissions table & storage bucket
-- 6. Scope public SELECT on CMS tables to is_active = true (editors retain full read)
-- 7. Disallow SVG uploads under avatars/ in public-assets
-- 8. Add rotate_my_calendar_token() RPC for calendar feed token hygiene
-- 9. Add covering indexes for unindexed foreign keys flagged by Supabase Advisor

-- 1. Cross-election nomination guard
drop policy if exists "HKN members can insert nominations when open" on public.election_nominations;
create policy "HKN members can insert nominations when open"
  on public.election_nominations for insert
  to authenticated
  with check (
    private.is_hkn_member()
    and nominated_by_profile_id = private.current_profile_id()
    and exists (
      select 1
      from public.elections e
      where e.id = election_nominations.election_id
        and e.status = 'nominations_open'
    )
    and exists (
      select 1
      from public.election_positions ep
      where ep.id = election_nominations.position_id
        and ep.election_id = election_nominations.election_id
    )
    and (
      (
        nominee_profile_id = private.current_profile_id()
        and status = 'accepted'
      )
      or (
        nominee_profile_id <> private.current_profile_id()
        and status = 'pending'
      )
    )
  );

-- 2. Cross-event registration shift integrity trigger
create or replace function private.guard_registration_shift_event_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.event_shifts s
    where s.id = new.shift_id
      and s.event_id = new.event_id
  ) then
    raise exception 'Shift does not belong to the specified event';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_registration_shift_event_match() from public;

drop trigger if exists trg_guard_registration_shift_event_match on public.event_registrations;
create trigger trg_guard_registration_shift_event_match
  before insert or update of event_id, shift_id
  on public.event_registrations
  for each row
  execute function private.guard_registration_shift_event_match();

-- 3. Enforce voting_enabled & Active Member / Officer / Advisor / Admin voting eligibility
create or replace function public.cast_secret_ballot(
  p_position_id uuid,
  p_candidate_profile_id uuid default null,
  p_is_abstain boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_voter_id uuid := private.current_profile_id();
  v_can_vote boolean := false;
  v_position public.election_positions%rowtype;
  v_election public.elections%rowtype;
begin
  if v_voter_id is null then
    raise exception 'Sign in required to vote';
  end if;

  select (
    p.membership_status = 'active_member'
    or p.is_officer
    or p.is_advisor
    or p.is_admin
  )
  into v_can_vote
  from public.profiles p
  where p.id = v_voter_id;

  if not coalesce(v_can_vote, false) then
    raise exception 'Only Active Members, Officers, Advisors, and Admins may cast a ballot';
  end if;

  select * into v_position
  from public.election_positions
  where id = p_position_id;

  if v_position.id is null then
    raise exception 'Position not found';
  end if;

  select * into v_election
  from public.elections
  where id = v_position.election_id;

  if not coalesce(v_election.voting_enabled, false)
     or v_election.status <> 'voting_open'
     or v_position.voting_status <> 'open' then
    raise exception 'Voting is not currently open for this position';
  end if;

  if not p_is_abstain then
    if p_candidate_profile_id is null then
      raise exception 'Select a candidate or choose Abstain';
    end if;

    if not exists (
      select 1
      from public.election_nominations n
      where n.position_id = p_position_id
        and n.nominee_profile_id = p_candidate_profile_id
        and n.status in ('accepted', 'dropped_down')
    ) then
      raise exception 'Selected candidate is not on the ballot for this position';
    end if;
  end if;

  begin
    insert into public.election_voter_receipts (position_id, voter_profile_id)
    values (p_position_id, v_voter_id);
  exception
    when unique_violation then
      raise exception 'ALREADY_VOTED';
  end;

  insert into public.election_ballots (position_id, candidate_profile_id, is_abstain)
  values (
    p_position_id,
    case when p_is_abstain then null else p_candidate_profile_id end,
    p_is_abstain
  );

  return true;
end;
$$;

revoke all on function public.cast_secret_ballot(uuid, uuid, boolean) from public;
grant execute on function public.cast_secret_ballot(uuid, uuid, boolean) to authenticated;

-- 4. Guard profiles.electee_level after initial onboarding completes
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
     or (old.profile_completed = true and new.electee_level is distinct from old.electee_level)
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

-- 5. Restrict requirement_submissions table & storage to HKN members
drop policy if exists "Members can manage own requirement submissions" on public.requirement_submissions;
create policy "Members can manage own requirement submissions"
  on public.requirement_submissions for all
  to authenticated
  using (
    private.is_hkn_member()
    and profile_id = private.current_profile_id()
  )
  with check (
    private.is_hkn_member()
    and profile_id = private.current_profile_id()
  );

drop policy if exists "Members can manage own requirement submission files" on storage.objects;
create policy "Members can manage own requirement submission files"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'requirement_submissions'
    and private.is_hkn_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'requirement_submissions'
    and private.is_hkn_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 6. Scope public SELECT on CMS tables to active rows only
drop policy if exists "Public can read leadership entries" on public.leadership_entries;
create policy "Public can read leadership entries"
  on public.leadership_entries for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Public can read sponsors" on public.sponsors;
create policy "Public can read sponsors"
  on public.sponsors for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Public can read impact metrics" on public.impact_metrics;
create policy "Public can read impact metrics"
  on public.impact_metrics for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Public can read chapter awards" on public.chapter_awards;
create policy "Public can read chapter awards"
  on public.chapter_awards for select
  to anon, authenticated
  using (is_active = true);

-- 7. Disallow SVG uploads under avatars/ in public-assets
drop policy if exists "Users can upload own avatar" on storage.objects;
create policy "Users can upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = auth.uid()::text
    and (lower(right(name, 4)) in ('.jpg', '.png') or lower(right(name, 5)) in ('.jpeg', '.webp'))
  );

drop policy if exists "Users can update own avatar" on storage.objects;
create policy "Users can update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = auth.uid()::text
  )
  with check (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = auth.uid()::text
    and (lower(right(name, 4)) in ('.jpg', '.png') or lower(right(name, 5)) in ('.jpeg', '.webp'))
  );

-- 8. Calendar feed token rotation RPC
create or replace function public.rotate_my_calendar_token()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := private.current_profile_id();
  v_new_token uuid := gen_random_uuid();
begin
  if v_profile_id is null then
    raise exception 'Sign in required';
  end if;

  insert into public.profile_calendar_tokens (profile_id, token)
  values (v_profile_id, v_new_token)
  on conflict (profile_id)
  do update set token = excluded.token;

  return v_new_token;
end;
$$;

revoke all on function public.rotate_my_calendar_token() from public;
grant execute on function public.rotate_my_calendar_token() to authenticated;

-- 8b. Atomic cancel_shift_rsvp_with_promotion returning the promoted profile_id (eliminates email TOCTOU race)
create or replace function public.cancel_shift_rsvp_with_promotion(p_shift_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := private.current_profile_id();
  v_shift public.event_shifts%rowtype;
  v_existing public.event_registrations%rowtype;
  v_promote_reg_id uuid;
  v_promoted_profile_id uuid;
begin
  if v_profile_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_shift
  from public.event_shifts
  where id = p_shift_id
  for update;

  if v_shift.id is null then
    raise exception 'Shift not found';
  end if;

  select * into v_existing
  from public.event_registrations
  where shift_id = p_shift_id
    and profile_id = v_profile_id;

  if v_existing.id is null or v_existing.rsvp_status = 'cancelled' then
    return null;
  end if;

  update public.event_registrations
  set
    rsvp_status = 'cancelled',
    updated_at = now()
  where id = v_existing.id;

  if v_existing.rsvp_status = 'registered' then
    select id, profile_id
    into v_promote_reg_id, v_promoted_profile_id
    from public.event_registrations
    where shift_id = p_shift_id
      and rsvp_status = 'waitlisted'
    order by created_at asc
    limit 1;

    if v_promote_reg_id is not null then
      update public.event_registrations
      set
        rsvp_status = 'registered',
        updated_at = now()
      where id = v_promote_reg_id;
    end if;
  end if;

  return v_promoted_profile_id;
end;
$$;

revoke all on function public.cancel_shift_rsvp_with_promotion(uuid) from public;
grant execute on function public.cancel_shift_rsvp_with_promotion(uuid) to authenticated;

-- 9. Covering indexes for unindexed foreign keys (Supabase Performance Advisor)
create index if not exists idx_adhoc_credits_profile_id on public.adhoc_credits (profile_id);
create index if not exists idx_adhoc_credits_awarded_by on public.adhoc_credits (awarded_by);
create index if not exists idx_adhoc_credits_req_cat_id on public.adhoc_credits (requirement_category_id);
create index if not exists idx_electee_requests_reviewed_by on public.electee_requests (reviewed_by);
create index if not exists idx_election_ballots_candidate on public.election_ballots (candidate_profile_id);
create index if not exists idx_election_nominations_nominee on public.election_nominations (nominee_profile_id);
create index if not exists idx_election_nominations_nominated_by on public.election_nominations (nominated_by_profile_id);
create index if not exists idx_election_voter_receipts_voter on public.election_voter_receipts (voter_profile_id);
create index if not exists idx_event_registrations_event_id on public.event_registrations (event_id);
create index if not exists idx_event_registrations_approved_by on public.event_registrations (approved_by);
create index if not exists idx_events_created_by on public.events (created_by);
create index if not exists idx_events_semester_id on public.events (semester_id);
create index if not exists idx_manual_req_checks_profile on public.manual_requirement_checks (profile_id);
create index if not exists idx_manual_req_checks_checked_by on public.manual_requirement_checks (checked_by);
create index if not exists idx_recruiter_links_created_by on public.recruiter_share_links (created_by);
create index if not exists idx_req_submissions_profile on public.requirement_submissions (profile_id);
create index if not exists idx_req_submissions_category on public.requirement_submissions (requirement_category_id);
