-- ============================================================================
-- IEEE-HKN Beta Epsilon MCP Server: Personal Access Tokens, Audit Logs & RPCs
-- Additive, idempotent migration (Step 1)
-- ============================================================================

-- 1. Personal Access Tokens for MCP clients
create table if not exists public.mcp_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  token_prefix text not null,
  token_hash text not null unique,
  access_mode text not null default 'read' check (access_mode in ('read', 'read_write')),
  expires_at timestamptz null,
  last_used_at timestamptz null,
  revoked_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_tokens_profile_created
  on public.mcp_tokens (profile_id, created_at desc);

create index if not exists idx_mcp_tokens_active_hash
  on public.mcp_tokens (token_hash)
  where revoked_at is null;

-- 2. MCP Tool Invocation Audit Logs
create table if not exists public.mcp_audit_logs (
  id uuid primary key default gen_random_uuid(),
  token_id uuid null references public.mcp_tokens(id) on delete set null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  tool_name text not null,
  is_write boolean not null default false,
  status text not null check (status in ('ok', 'error', 'denied')),
  summary text null,
  duration_ms integer null,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_audit_logs_profile_created
  on public.mcp_audit_logs (profile_id, created_at desc);

create index if not exists idx_mcp_audit_logs_created
  on public.mcp_audit_logs (created_at desc);

-- 3. Row-Level Security & Grants
alter table public.mcp_tokens enable row level security;
alter table public.mcp_audit_logs enable row level security;

revoke all on table public.mcp_tokens from public, anon;
revoke all on table public.mcp_audit_logs from public, anon;

grant select, insert, update, delete on table public.mcp_tokens to authenticated;
grant all on table public.mcp_tokens to service_role;

grant select on table public.mcp_audit_logs to authenticated;
grant all on table public.mcp_audit_logs to service_role;

drop policy if exists mcp_tokens_select_own_or_admin on public.mcp_tokens;
create policy mcp_tokens_select_own_or_admin
  on public.mcp_tokens
  for select
  to authenticated
  using (
    profile_id = private.current_profile_id()
    or private.is_admin_or_advisor()
  );

drop policy if exists mcp_tokens_insert_own_member on public.mcp_tokens;
create policy mcp_tokens_insert_own_member
  on public.mcp_tokens
  for insert
  to authenticated
  with check (
    profile_id = private.current_profile_id()
    and private.is_hkn_member()
  );

drop policy if exists mcp_tokens_update_own_or_admin on public.mcp_tokens;
create policy mcp_tokens_update_own_or_admin
  on public.mcp_tokens
  for update
  to authenticated
  using (
    profile_id = private.current_profile_id()
    or private.is_admin_or_advisor()
  )
  with check (
    profile_id = private.current_profile_id()
    or private.is_admin_or_advisor()
  );

drop policy if exists mcp_tokens_delete_own on public.mcp_tokens;
create policy mcp_tokens_delete_own
  on public.mcp_tokens
  for delete
  to authenticated
  using (profile_id = private.current_profile_id());

drop policy if exists mcp_audit_logs_select_own_or_admin on public.mcp_audit_logs;
create policy mcp_audit_logs_select_own_or_admin
  on public.mcp_audit_logs
  for select
  to authenticated
  using (
    profile_id = private.current_profile_id()
    or private.is_admin_or_advisor()
  );

-- 4. Service-Role MCP RSVP RPCs
-- Mirror rsvp_for_shift / cancel_shift_rsvp_with_promotion using explicit p_profile_id.

create or replace function public.mcp_rsvp_for_shift(
  p_profile_id uuid,
  p_shift_id uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_shift public.event_shifts%rowtype;
  v_event public.events%rowtype;
  v_existing public.event_registrations%rowtype;
  v_reg_count integer;
  v_next_status text;
  v_is_member boolean;
  v_can_approve boolean;
begin
  if p_profile_id is null then
    raise exception 'Profile ID required';
  end if;

  select * into v_profile
  from public.profiles
  where id = p_profile_id;

  if v_profile.id is null then
    raise exception 'Profile not found';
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

  if v_event.id is null then
    raise exception 'Event not found';
  end if;

  v_can_approve := (
    coalesce(v_profile.is_admin, false)
    or coalesce(v_profile.can_approve_any_attendance, false)
    or v_event.created_by = v_profile.id
  );

  if not v_event.is_published and not v_can_approve then
    raise exception 'Event is not published';
  end if;

  v_is_member := (
    v_profile.membership_status in ('electee', 'active_member', 'inactive_member', 'alumni')
    or coalesce(v_profile.is_admin, false)
    or coalesce(v_profile.is_advisor, false)
    or coalesce(v_profile.is_officer, false)
  );

  if v_event.visibility = 'hkn_only' and not v_is_member then
    raise exception 'This event is restricted to HKN members';
  end if;

  select * into v_existing
  from public.event_registrations
  where shift_id = p_shift_id
    and profile_id = p_profile_id;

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
      p_profile_id,
      v_next_status,
      'pending'
    );
  end if;

  return v_next_status;
end;
$$;

revoke all on function public.mcp_rsvp_for_shift(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mcp_rsvp_for_shift(uuid, uuid) to service_role;

create or replace function public.mcp_cancel_shift_rsvp(
  p_profile_id uuid,
  p_shift_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shift public.event_shifts%rowtype;
  v_existing public.event_registrations%rowtype;
  v_promote_reg_id uuid;
  v_promoted_profile_id uuid;
begin
  if p_profile_id is null then
    raise exception 'Profile ID required';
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
    and profile_id = p_profile_id;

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

revoke all on function public.mcp_cancel_shift_rsvp(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mcp_cancel_shift_rsvp(uuid, uuid) to service_role;
