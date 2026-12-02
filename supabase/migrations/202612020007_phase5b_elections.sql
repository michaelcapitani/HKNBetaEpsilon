-- Phase 5B: Officer Elections, Nominations Board & Strictly Unlinked Secret Ballot
-- Security design:
-- - RLS enabled on every public table
-- - Secret ballot anonymity guaranteed at the schema level:
--     * `public.election_voter_receipts` records WHO voted (enforcing 1 vote per position)
--     * `public.election_ballots` records WHAT was voted (ZERO voter_profile_id, ZERO timestamp!)
--     * Direct SELECT/INSERT on `election_ballots` is blocked for all roles; all votes go through
--       `public.cast_secret_ballot()` and tallies go through `public.get_position_tally()`

-- 1. Non-exposed helper for election managers
create or replace function private.can_manage_elections()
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
      and (p.is_admin = true or p.can_manage_elections = true)
  );
$$;

revoke all on function private.can_manage_elections() from public;
grant execute on function private.can_manage_elections() to authenticated;

-- 2. Election Instances
create table if not exists public.elections (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid references public.semesters (id) on delete set null,
  title text not null,
  description text not null default '',
  status text not null default 'draft'
    check (status in ('draft', 'nominations_open', 'voting_open', 'closed')),
  nominations_open_at timestamptz,
  nominations_close_at timestamptz,
  voting_enabled boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.elections enable row level security;

drop policy if exists "HKN members can view non-draft elections" on public.elections;
create policy "HKN members can view non-draft elections"
  on public.elections for select
  to authenticated
  using (
    private.can_manage_elections()
    or (private.is_hkn_member() and status <> 'draft')
  );

drop policy if exists "Election managers can manage elections" on public.elections;
create policy "Election managers can manage elections"
  on public.elections for all
  to authenticated
  using (private.can_manage_elections())
  with check (private.can_manage_elections());

-- 3. Officer Positions within an Election (ordered for Drop-Down support)
create table if not exists public.election_positions (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections (id) on delete cascade,
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  voting_status text not null default 'pending'
    check (voting_status in ('pending', 'open', 'closed')),
  winner_profile_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_election_positions_election
  on public.election_positions (election_id, sort_order);

alter table public.election_positions enable row level security;

drop policy if exists "HKN members can view positions for visible elections" on public.election_positions;
create policy "HKN members can view positions for visible elections"
  on public.election_positions for select
  to authenticated
  using (
    private.can_manage_elections()
    or (
      private.is_hkn_member()
      and exists (
        select 1
        from public.elections e
        where e.id = election_positions.election_id
          and e.status <> 'draft'
      )
    )
  );

drop policy if exists "Election managers can manage election positions" on public.election_positions;
create policy "Election managers can manage election positions"
  on public.election_positions for all
  to authenticated
  using (private.can_manage_elections())
  with check (private.can_manage_elections());

-- 4. Nominations Board (with Accept / Decline & Drop-Down status)
create table if not exists public.election_nominations (
  id uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections (id) on delete cascade,
  position_id uuid not null references public.election_positions (id) on delete cascade,
  nominee_profile_id uuid not null references public.profiles (id) on delete cascade,
  nominated_by_profile_id uuid references public.profiles (id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'dropped_down')),
  statement text,
  notified_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (position_id, nominee_profile_id)
);

create index if not exists idx_election_nominations_position
  on public.election_nominations (position_id, status);

alter table public.election_nominations enable row level security;

drop policy if exists "HKN members can view nominations" on public.election_nominations;
create policy "HKN members can view nominations"
  on public.election_nominations for select
  to authenticated
  using (
    private.can_manage_elections()
    or (
      private.is_hkn_member()
      and exists (
        select 1
        from public.elections e
        where e.id = election_nominations.election_id
          and e.status <> 'draft'
      )
    )
  );

drop policy if exists "HKN members can nominate during open nominations" on public.election_nominations;
create policy "HKN members can nominate during open nominations"
  on public.election_nominations for insert
  to authenticated
  with check (
    private.can_manage_elections()
    or (
      private.is_hkn_member()
      and nominated_by_profile_id = private.current_profile_id()
      and status = 'pending'
      and exists (
        select 1
        from public.elections e
        where e.id = election_nominations.election_id
          and e.status = 'nominations_open'
      )
    )
  );

drop policy if exists "Nominees can accept or decline their own nomination" on public.election_nominations;
create policy "Nominees can accept or decline their own nomination"
  on public.election_nominations for update
  to authenticated
  using (nominee_profile_id = private.current_profile_id())
  with check (
    nominee_profile_id = private.current_profile_id()
    and status in ('accepted', 'declined')
  );

drop policy if exists "Election managers can manage all nominations" on public.election_nominations;
create policy "Election managers can manage all nominations"
  on public.election_nominations for all
  to authenticated
  using (private.can_manage_elections())
  with check (private.can_manage_elections());

-- 5. Strictly Unlinked Secret Ballot Tables
--    a) election_voter_receipts: records ONLY that a voter cast a ballot for a position
create table if not exists public.election_voter_receipts (
  id uuid primary key default gen_random_uuid(),
  position_id uuid not null references public.election_positions (id) on delete cascade,
  voter_profile_id uuid not null references public.profiles (id) on delete cascade,
  voted_at timestamptz not null default now(),
  unique (position_id, voter_profile_id)
);

alter table public.election_voter_receipts enable row level security;

drop policy if exists "Voters can view their own receipts" on public.election_voter_receipts;
create policy "Voters can view their own receipts"
  on public.election_voter_receipts for select
  to authenticated
  using (voter_profile_id = private.current_profile_id());

drop policy if exists "Election managers can view voter turnout receipts" on public.election_voter_receipts;
create policy "Election managers can view voter turnout receipts"
  on public.election_voter_receipts for select
  to authenticated
  using (private.can_manage_elections());

--    b) election_ballots: NO voter_profile_id, NO timestamp! Zero direct client access!
create table if not exists public.election_ballots (
  id uuid primary key default gen_random_uuid(),
  position_id uuid not null references public.election_positions (id) on delete cascade,
  candidate_profile_id uuid references public.profiles (id) on delete set null,
  is_abstain boolean not null default false,
  check (
    (is_abstain = true and candidate_profile_id is null)
    or (is_abstain = false and candidate_profile_id is not null)
  )
);

create index if not exists idx_election_ballots_position
  on public.election_ballots (position_id);

alter table public.election_ballots enable row level security;
-- Intentionally NO SELECT/INSERT/UPDATE/DELETE RLS policies on public.election_ballots!
-- All ballot casting & tallying happen strictly via SECURITY DEFINER RPCs below.

-- 6. Atomic Secret Ballot Casting RPC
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
  v_position public.election_positions%rowtype;
  v_election public.elections%rowtype;
begin
  if v_voter_id is null or not private.is_hkn_member() then
    raise exception 'Only signed-in HKN members may vote';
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

  if v_election.status <> 'voting_open' or v_position.voting_status <> 'open' then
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

  -- Record voter receipt (unique constraint prevents double voting)
  begin
    insert into public.election_voter_receipts (position_id, voter_profile_id)
    values (p_position_id, v_voter_id);
  exception
    when unique_violation then
      raise exception 'ALREADY_VOTED';
  end;

  -- Record strictly anonymized ballot (no voter ID, no timestamp)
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

-- 7. Anonymized Position Tally RPC
create or replace function public.get_position_tally(p_position_id uuid)
returns table (
  candidate_profile_id uuid,
  is_abstain boolean,
  vote_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_position public.election_positions%rowtype;
begin
  select * into v_position
  from public.election_positions
  where id = p_position_id;

  if v_position.id is null then
    return;
  end if;

  if not private.can_manage_elections() then
    if not private.is_hkn_member() or v_position.voting_status <> 'closed' then
      return;
    end if;
  end if;

  return query
  select
    b.candidate_profile_id,
    b.is_abstain,
    count(*)::integer as vote_count
  from public.election_ballots b
  where b.position_id = p_position_id
  group by b.candidate_profile_id, b.is_abstain
  order by vote_count desc;
end;
$$;

revoke all on function public.get_position_tally(uuid) from public;
grant execute on function public.get_position_tally(uuid) to authenticated;
