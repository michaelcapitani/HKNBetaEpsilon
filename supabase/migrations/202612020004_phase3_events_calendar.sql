-- Phase 3: Multi-Shift Events, Waitlists, Calendar Feeds, QR Check-In & Creator Attendance Approval
-- Security design:
-- - RLS enabled on every public table
-- - Uses `TO authenticated` / `TO anon` + `(select auth.uid())`
-- - Internal helper functions placed in non-exposed `private` schema with `SET search_path = ''`
-- - Capacity locking, automatic waitlist promotion, and QR check-in enforced atomically in SECURITY DEFINER RPCs
-- - Personal iCal feed authorized strictly by per-profile `calendar_feed_token` UUID

-- 1. Core tables
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid references public.semesters (id) on delete set null,
  requirement_category_id uuid references public.requirement_categories (id) on delete set null,
  title text not null,
  description text not null default '',
  location text not null default '',
  event_type text not null default 'general'
    check (event_type in ('general', 'service', 'professional', 'social', 'tutoring', 'electee')),
  visibility text not null default 'public'
    check (visibility in ('public', 'umich', 'hkn_only')),
  default_credit_value numeric(5,2) not null default 1.00
    check (default_credit_value >= 0),
  created_by uuid references public.profiles (id) on delete set null,
  is_published boolean not null default true,
  qr_checkin_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_events_semester on public.events (semester_id);
create index if not exists idx_events_visibility on public.events (visibility, is_published);
create index if not exists idx_events_created_by on public.events (created_by);

create table if not exists public.event_shifts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  label text not null default 'Main Session',
  start_time timestamptz not null,
  end_time timestamptz not null,
  capacity integer check (capacity is null or capacity > 0),
  credit_override numeric(5,2) check (credit_override is null or credit_override >= 0),
  checkin_code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists idx_event_shifts_event_id on public.event_shifts (event_id, sort_order, start_time);
create index if not exists idx_event_shifts_start_time on public.event_shifts (start_time);

create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  shift_id uuid not null references public.event_shifts (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  rsvp_status text not null default 'registered'
    check (rsvp_status in ('registered', 'waitlisted', 'cancelled')),
  attendance_status text not null default 'pending'
    check (attendance_status in ('pending', 'approved', 'rejected', 'no_show')),
  is_walkin boolean not null default false,
  credits_awarded numeric(5,2) check (credits_awarded is null or credits_awarded >= 0),
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shift_id, profile_id)
);

create index if not exists idx_event_regs_shift_status on public.event_registrations (shift_id, rsvp_status, created_at);
create index if not exists idx_event_regs_profile on public.event_registrations (profile_id, attendance_status);
create index if not exists idx_event_regs_event on public.event_registrations (event_id);

-- 2. Private SECURITY DEFINER helpers
create or replace function private.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.profiles p
  where p.auth_user_id = (select auth.uid())
  limit 1;
$$;

revoke all on function private.current_profile_id() from public;
grant execute on function private.current_profile_id() to authenticated;

create or replace function private.can_create_events()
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
        or p.is_officer = true
        or p.can_create_events = true
      )
  );
$$;

revoke all on function private.can_create_events() from public;
grant execute on function private.can_create_events() to authenticated;

create or replace function private.can_approve_event(p_event_id uuid)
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
        or p.can_approve_any_attendance = true
        or exists (
          select 1
          from public.events e
          where e.id = p_event_id
            and e.created_by = p.id
        )
      )
  );
$$;

revoke all on function private.can_approve_event(uuid) from public;
grant execute on function private.can_approve_event(uuid) to authenticated;

-- 3. Enable RLS
alter table public.events enable row level security;
alter table public.event_shifts enable row level security;
alter table public.event_registrations enable row level security;

-- Events RLS
drop policy if exists "Public can view published public events" on public.events;
create policy "Public can view published public events"
  on public.events for select
  to anon
  using (is_published = true and visibility = 'public');

drop policy if exists "Authenticated users can view permitted events" on public.events;
create policy "Authenticated users can view permitted events"
  on public.events for select
  to authenticated
  using (
    private.can_create_events()
    or private.is_roster_viewer()
    or (
      is_published = true
      and (
        visibility in ('public', 'umich')
        or (visibility = 'hkn_only' and private.is_hkn_member())
      )
    )
  );

drop policy if exists "Event creators can insert events" on public.events;
create policy "Event creators can insert events"
  on public.events for insert
  to authenticated
  with check (private.can_create_events());

drop policy if exists "Event approvers can update events" on public.events;
create policy "Event approvers can update events"
  on public.events for update
  to authenticated
  using (private.can_approve_event(id))
  with check (private.can_approve_event(id));

drop policy if exists "Event approvers can delete events" on public.events;
create policy "Event approvers can delete events"
  on public.events for delete
  to authenticated
  using (private.can_approve_event(id));

-- Event Shifts RLS
drop policy if exists "Public can view shifts for published public events" on public.event_shifts;
create policy "Public can view shifts for published public events"
  on public.event_shifts for select
  to anon
  using (
    exists (
      select 1
      from public.events e
      where e.id = event_shifts.event_id
        and e.is_published = true
        and e.visibility = 'public'
    )
  );

drop policy if exists "Authenticated users can view shifts for permitted events" on public.event_shifts;
create policy "Authenticated users can view shifts for permitted events"
  on public.event_shifts for select
  to authenticated
  using (
    exists (
      select 1
      from public.events e
      where e.id = event_shifts.event_id
        and (
          private.can_create_events()
          or private.is_roster_viewer()
          or (
            e.is_published = true
            and (
              e.visibility in ('public', 'umich')
              or (e.visibility = 'hkn_only' and private.is_hkn_member())
            )
          )
        )
    )
  );

drop policy if exists "Event approvers can insert shifts" on public.event_shifts;
create policy "Event approvers can insert shifts"
  on public.event_shifts for insert
  to authenticated
  with check (private.can_approve_event(event_id));

drop policy if exists "Event approvers can update shifts" on public.event_shifts;
create policy "Event approvers can update shifts"
  on public.event_shifts for update
  to authenticated
  using (private.can_approve_event(event_id))
  with check (private.can_approve_event(event_id));

drop policy if exists "Event approvers can delete shifts" on public.event_shifts;
create policy "Event approvers can delete shifts"
  on public.event_shifts for delete
  to authenticated
  using (private.can_approve_event(event_id));

-- Event Registrations RLS
drop policy if exists "Users can view own registrations" on public.event_registrations;
create policy "Users can view own registrations"
  on public.event_registrations for select
  to authenticated
  using (profile_id = private.current_profile_id());

drop policy if exists "Event approvers and roster viewers can view registrations" on public.event_registrations;
create policy "Event approvers and roster viewers can view registrations"
  on public.event_registrations for select
  to authenticated
  using (
    private.can_approve_event(event_id)
    or private.is_roster_viewer()
  );

drop policy if exists "Event approvers can manage registrations" on public.event_registrations;
create policy "Event approvers can manage registrations"
  on public.event_registrations for all
  to authenticated
  using (private.can_approve_event(event_id))
  with check (private.can_approve_event(event_id));

-- 4. Aggregate shift counts RPC (zero PII exposed)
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
  left join public.event_registrations r on r.shift_id = s.id
  where p_event_ids is null or s.event_id = any(p_event_ids)
  group by s.id;
$$;

revoke all on function public.get_shift_counts(uuid[]) from public;
grant execute on function public.get_shift_counts(uuid[]) to anon, authenticated;

-- 5. Atomic RSVP with Capacity Lock & Waitlist
create or replace function public.rsvp_for_shift(p_shift_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := private.current_profile_id();
  v_shift public.event_shifts%rowtype;
  v_event public.events%rowtype;
  v_existing public.event_registrations%rowtype;
  v_reg_count integer;
  v_next_status text;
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

  select * into v_event
  from public.events
  where id = v_shift.event_id;

  if not v_event.is_published and not private.can_approve_event(v_event.id) then
    raise exception 'Event is not published';
  end if;

  if v_event.visibility = 'hkn_only' and not private.is_hkn_member() then
    raise exception 'This event is restricted to HKN members';
  end if;

  select * into v_existing
  from public.event_registrations
  where shift_id = p_shift_id
    and profile_id = v_profile_id;

  if v_existing.id is not null and v_existing.rsvp_status in ('registered', 'waitlisted') then
    return v_existing.rsvp_status;
  end if;

  select count(*)::integer into v_reg_count
  from public.event_registrations
  where shift_id = p_shift_id
    and rsvp_status = 'registered';

  if v_shift.capacity is null or v_reg_count < v_shift.capacity then
    v_next_status := 'registered';
  else
    v_next_status := 'waitlisted';
  end if;

  if v_existing.id is not null then
    update public.event_registrations
    set
      rsvp_status = v_next_status,
      attendance_status = 'pending',
      updated_at = now()
    where id = v_existing.id;
  else
    insert into public.event_registrations (
      event_id,
      shift_id,
      profile_id,
      rsvp_status,
      attendance_status
    )
    values (
      v_event.id,
      p_shift_id,
      v_profile_id,
      v_next_status,
      'pending'
    );
  end if;

  return v_next_status;
end;
$$;

revoke all on function public.rsvp_for_shift(uuid) from public;
grant execute on function public.rsvp_for_shift(uuid) to authenticated;

-- 6. Atomic Cancel RSVP with Automatic Waitlist Promotion
create or replace function public.cancel_shift_rsvp(p_shift_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := private.current_profile_id();
  v_shift public.event_shifts%rowtype;
  v_existing public.event_registrations%rowtype;
  v_promote_id uuid;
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
    return false;
  end if;

  update public.event_registrations
  set
    rsvp_status = 'cancelled',
    updated_at = now()
  where id = v_existing.id;

  -- If a confirmed seat was freed, promote the earliest waitlisted member
  if v_existing.rsvp_status = 'registered' then
    select id into v_promote_id
    from public.event_registrations
    where shift_id = p_shift_id
      and rsvp_status = 'waitlisted'
    order by created_at asc
    limit 1;

    if v_promote_id is not null then
      update public.event_registrations
      set
        rsvp_status = 'registered',
        updated_at = now()
      where id = v_promote_id;
    end if;
  end if;

  return true;
end;
$$;

revoke all on function public.cancel_shift_rsvp(uuid) from public;
grant execute on function public.cancel_shift_rsvp(uuid) to authenticated;

-- 7. QR / Check-In Code Self Check-In RPC
create or replace function public.qr_checkin_shift(p_shift_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := private.current_profile_id();
  v_shift public.event_shifts%rowtype;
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

  if not v_event.qr_checkin_enabled then
    raise exception 'QR check-in is disabled for this event';
  end if;

  if upper(trim(coalesce(p_code, ''))) <> upper(v_shift.checkin_code) then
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
grant execute on function public.qr_checkin_shift(uuid, text) to authenticated;

-- 8. Token-Authorized Personal iCal Feed RPC (no session cookie required)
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
  select * into v_profile
  from public.profiles
  where calendar_feed_token = p_token;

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

-- 9. Seed 2 starter Fall 2026 events if events table is empty
do $$
declare
  v_semester_id uuid;
  v_service_cat uuid;
  v_prof_cat uuid;
  v_event_1 uuid;
  v_event_2 uuid;
begin
  if exists (select 1 from public.events limit 1) then
    return;
  end if;

  select id into v_semester_id from public.semesters where is_active = true limit 1;
  select id into v_service_cat from public.requirement_categories where slug like '%service%' limit 1;
  select id into v_prof_cat from public.requirement_categories where slug like '%professional%' limit 1;

  insert into public.events (
    semester_id, requirement_category_id, title, description, location,
    event_type, visibility, default_credit_value, is_published, qr_checkin_enabled
  )
  values (
    v_semester_id,
    v_service_cat,
    'EECS Peer Tutoring & dB Café Study Hours',
    'Volunteer to tutor EECS 203, 215, 270, 280, and 281 students in the HKN lounge or staff dB Café.',
    'EECS 2901 · HKN Lounge (North Campus)',
    'tutoring',
    'public',
    1.50,
    true,
    true
  )
  returning id into v_event_1;

  insert into public.event_shifts (event_id, label, start_time, end_time, capacity, sort_order)
  values
    (v_event_1, 'Shift 1 · Early Afternoon', now() + interval '3 days' + interval '13 hours', now() + interval '3 days' + interval '14 hours 30 minutes', 6, 1),
    (v_event_1, 'Shift 2 · Late Afternoon', now() + interval '3 days' + interval '14 hours 30 minutes', now() + interval '3 days' + interval '16 hours', 6, 2);

  insert into public.events (
    semester_id, requirement_category_id, title, description, location,
    event_type, visibility, default_credit_value, is_published, qr_checkin_enabled
  )
  values (
    v_semester_id,
    v_prof_cat,
    'IEEE-HKN Technical Resume Review & Hardware Tech Talk',
    'Bring your resume for 1-on-1 feedback from senior HKN members and industry alumni, followed by a short VLSI & embedded systems tech talk.',
    'EECS 1500 Auditorium',
    'professional',
    'public',
    1.00,
    true,
    true
  )
  returning id into v_event_2;

  insert into public.event_shifts (event_id, label, start_time, end_time, capacity, sort_order)
  values
    (v_event_2, 'Main Session', now() + interval '6 days' + interval '18 hours', now() + interval '6 days' + interval '19 hours 30 minutes', 40, 1);
end $$;
