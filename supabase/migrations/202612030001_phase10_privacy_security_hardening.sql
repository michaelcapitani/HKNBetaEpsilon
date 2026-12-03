-- Phase 10: Public Data Exposure, Privacy & Security Hardening
-- Addresses all HIGH, MEDIUM, and LOW database findings from the Phase 10 Security Audit:
-- H1: Move event_shifts.checkin_code into private-RLS public.event_shift_secrets
-- H2: Move profiles.calendar_feed_token into owner-only public.profile_calendar_tokens
-- H3: Enforce is_published and hkn_only visibility inside qr_checkin_shift()
-- H4: Replace broad nominee UPDATE RLS on election_nominations with respond_to_nomination() RPC
--     and allow self-nomination as 'accepted' on INSERT
-- M1: Filter get_shift_counts() by event publication & caller visibility
-- L3: Restrict resumes Storage & member_resumes uploads to HKN members
-- L4: Guard claim_my_profile() UPDATE so an already-claimed profile cannot be overwritten

-- ============================================================================
-- H1. Event Shift Check-In Secrets (Organizer-Only RLS)
-- ============================================================================
create table if not exists public.event_shift_secrets (
  shift_id uuid primary key references public.event_shifts (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  checkin_code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
);

create index if not exists idx_event_shift_secrets_event
  on public.event_shift_secrets (event_id);

alter table public.event_shift_secrets enable row level security;

drop policy if exists "Event approvers can view shift secrets" on public.event_shift_secrets;
create policy "Event approvers can view shift secrets"
  on public.event_shift_secrets for select
  to authenticated
  using (private.can_approve_event(event_id));

drop policy if exists "Event approvers can manage shift secrets" on public.event_shift_secrets;
create policy "Event approvers can manage shift secrets"
  on public.event_shift_secrets for all
  to authenticated
  using (private.can_approve_event(event_id))
  with check (private.can_approve_event(event_id));

-- Backfill existing codes if checkin_code still exists on public.event_shifts
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'event_shifts'
      and column_name = 'checkin_code'
  ) then
    execute $sql$
      insert into public.event_shift_secrets (shift_id, event_id, checkin_code)
      select id, event_id, checkin_code
      from public.event_shifts
      on conflict (shift_id) do nothing
    $sql$;
  else
    insert into public.event_shift_secrets (shift_id, event_id)
    select id, event_id
    from public.event_shifts
    on conflict (shift_id) do nothing;
  end if;
end $$;

create or replace function private.ensure_event_shift_secret()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.event_shift_secrets (shift_id, event_id)
  values (new.id, new.event_id)
  on conflict (shift_id) do nothing;
  return new;
end;
$$;

revoke all on function private.ensure_event_shift_secret() from public;

drop trigger if exists trg_ensure_event_shift_secret on public.event_shifts;
create trigger trg_ensure_event_shift_secret
  after insert on public.event_shifts
  for each row
  execute function private.ensure_event_shift_secret();

alter table public.event_shifts drop column if exists checkin_code;

-- ============================================================================
-- H3. Harden qr_checkin_shift() (read event_shift_secrets + visibility guards)
-- ============================================================================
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
  v_existing public.event_registrations%rowtype;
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

  select * into v_existing
  from public.event_registrations
  where shift_id = p_shift_id
    and profile_id = v_profile_id;

  if v_existing.id is not null then
    update public.event_registrations
    set
      rsvp_status = 'registered',
      notes = coalesce(nullif(trim(notes), ''), 'Checked in via QR code'),
      updated_at = now()
    where id = v_existing.id;
  else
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
    );
  end if;

  return 'checked_in';
end;
$$;

revoke all on function public.qr_checkin_shift(uuid, text) from public;
revoke all on function public.qr_checkin_shift(uuid, text) from anon;
grant execute on function public.qr_checkin_shift(uuid, text) to authenticated;

-- ============================================================================
-- H2. Owner-Only Profile Calendar Feed Tokens
-- ============================================================================
create table if not exists public.profile_calendar_tokens (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  token uuid unique not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);

alter table public.profile_calendar_tokens enable row level security;

drop policy if exists "Users can view their own calendar feed token" on public.profile_calendar_tokens;
create policy "Users can view their own calendar feed token"
  on public.profile_calendar_tokens for select
  to authenticated
  using (profile_id = private.current_profile_id());

-- Backfill existing tokens if calendar_feed_token still exists on public.profiles
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'calendar_feed_token'
  ) then
    execute $sql$
      insert into public.profile_calendar_tokens (profile_id, token)
      select id, calendar_feed_token
      from public.profiles
      where calendar_feed_token is not null
      on conflict (profile_id) do nothing
    $sql$;
  else
    insert into public.profile_calendar_tokens (profile_id)
    select id
    from public.profiles
    on conflict (profile_id) do nothing;
  end if;
end $$;

create or replace function private.ensure_profile_calendar_token()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profile_calendar_tokens (profile_id)
  values (new.id)
  on conflict (profile_id) do nothing;
  return new;
end;
$$;

revoke all on function private.ensure_profile_calendar_token() from public;

drop trigger if exists trg_ensure_profile_calendar_token on public.profiles;
create trigger trg_ensure_profile_calendar_token
  after insert on public.profiles
  for each row
  execute function private.ensure_profile_calendar_token();

-- Update get_ical_feed_events() to read from public.profile_calendar_tokens
create or replace function public.get_ical_feed_events(p_token uuid)
returns table (
  shift_id uuid,
  event_id uuid,
  title text,
  shift_label text,
  description text,
  location text,
  start_time timestamptz,
  end_time timestamptz,
  rsvp_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_is_hkn boolean;
begin
  select p.* into v_profile
  from public.profile_calendar_tokens t
  join public.profiles p on p.id = t.profile_id
  where t.token = p_token;

  if v_profile.id is null then
    return;
  end if;

  v_is_hkn := (
    v_profile.membership_status <> 'umich_user'
    or v_profile.is_admin
    or v_profile.is_advisor
    or v_profile.is_officer
  );

  return query
  select
    s.id as shift_id,
    e.id as event_id,
    e.title,
    s.label as shift_label,
    e.description,
    e.location,
    s.start_time,
    s.end_time,
    r.rsvp_status
  from public.event_shifts s
  join public.events e on e.id = s.event_id
  left join public.event_registrations r
    on r.shift_id = s.id
   and r.profile_id = v_profile.id
   and r.rsvp_status in ('registered', 'waitlisted')
  where e.is_published = true
    and (
      r.id is not null
      or e.visibility in ('public', 'umich')
      or (e.visibility = 'hkn_only' and v_is_hkn)
    )
  order by s.start_time asc;
end;
$$;

revoke all on function public.get_ical_feed_events(uuid) from public;
grant execute on function public.get_ical_feed_events(uuid) to anon, authenticated;

alter table public.profiles drop column if exists calendar_feed_token;

-- ============================================================================
-- H4. Harden election_nominations (RPC for nominee response + self-nomination)
-- ============================================================================
drop policy if exists "HKN members can nominate during open nominations" on public.election_nominations;
create policy "HKN members can nominate during open nominations"
  on public.election_nominations for insert
  to authenticated
  with check (
    private.can_manage_elections()
    or (
      private.is_hkn_member()
      and nominated_by_profile_id = private.current_profile_id()
      and (
        status = 'pending'
        or (
          nominee_profile_id = private.current_profile_id()
          and status = 'accepted'
        )
      )
      and exists (
        select 1
        from public.elections e
        where e.id = election_nominations.election_id
          and e.status = 'nominations_open'
      )
    )
  );

drop policy if exists "Nominees can accept or decline their own nomination" on public.election_nominations;

create or replace function public.respond_to_nomination(
  p_nomination_id uuid,
  p_decision text,
  p_statement text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := private.current_profile_id();
  v_nom public.election_nominations%rowtype;
  v_pos public.election_positions%rowtype;
  v_elec public.elections%rowtype;
begin
  if v_profile_id is null then
    raise exception 'Authentication required';
  end if;

  if p_decision not in ('accepted', 'declined') then
    raise exception 'Invalid decision';
  end if;

  select * into v_nom
  from public.election_nominations
  where id = p_nomination_id;

  if v_nom.id is null or v_nom.nominee_profile_id <> v_profile_id then
    raise exception 'Nomination not found';
  end if;

  select * into v_pos
  from public.election_positions
  where id = v_nom.position_id;

  select * into v_elec
  from public.elections
  where id = v_nom.election_id;

  if v_elec.status = 'closed' or v_pos.voting_status <> 'pending' then
    raise exception 'Nomination responses are closed for this position';
  end if;

  update public.election_nominations
  set
    status = p_decision,
    statement = case when p_decision = 'accepted' then nullif(trim(coalesce(p_statement, '')), '') else null end,
    responded_at = now()
  where id = p_nomination_id;

  return true;
end;
$$;

revoke all on function public.respond_to_nomination(uuid, text, text) from public;
revoke all on function public.respond_to_nomination(uuid, text, text) from anon;
grant execute on function public.respond_to_nomination(uuid, text, text) to authenticated;

-- ============================================================================
-- M1. Filter get_shift_counts() by Event Publication & Caller Visibility
-- ============================================================================
create or replace function public.get_shift_counts(p_event_ids uuid[] default null)
returns table (
  shift_id uuid,
  registered_count integer,
  waitlisted_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id as shift_id,
    count(r.id) filter (where r.rsvp_status = 'registered')::integer as registered_count,
    count(r.id) filter (where r.rsvp_status = 'waitlisted')::integer as waitlisted_count
  from public.event_shifts s
  join public.events e on e.id = s.event_id
  left join public.event_registrations r on r.shift_id = s.id
  where (p_event_ids is null or s.event_id = any(p_event_ids))
    and (
      private.can_create_events()
      or private.is_roster_viewer()
      or (
        e.is_published = true
        and (
          e.visibility = 'public'
          or ((select auth.uid()) is not null and e.visibility = 'umich')
          or (e.visibility = 'hkn_only' and private.is_hkn_member())
        )
      )
    )
  group by s.id;
$$;

revoke all on function public.get_shift_counts(uuid[]) from public;
grant execute on function public.get_shift_counts(uuid[]) to anon, authenticated;

-- ============================================================================
-- L3. Restrict Resumes Storage & member_resumes to HKN Members
-- ============================================================================
drop policy if exists "Members can manage own resume PDF" on storage.objects;
create policy "Members can manage own resume PDF"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'resumes'
    and private.is_hkn_member()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'resumes'
    and private.is_hkn_member()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Members can view and manage own resume record" on public.member_resumes;
create policy "Members can view and manage own resume record"
  on public.member_resumes for all
  to authenticated
  using (
    profile_id = private.current_profile_id()
    and private.is_hkn_member()
  )
  with check (
    profile_id = private.current_profile_id()
    and private.is_hkn_member()
  );

-- ============================================================================
-- L4. Guard claim_my_profile() so claimed profiles cannot be overwritten
-- ============================================================================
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
    and (auth_user_id is null or auth_user_id = v_uid)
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
