-- General Polls / Chapter Votes, Tutoring Courses, Google Calendar Auto-Sync Pref,
-- dB Cafe Hours & Menu, and Member Profile Awards & Officer History

-- ============================================================================
-- 1. Profile Extensions: Tutoring Courses & Calendar Auto-Sync Preference
-- ============================================================================
alter table public.profiles
  add column if not exists tutoring_courses text[] not null default '{}',
  add column if not exists gcal_auto_sync boolean not null default false;

-- ============================================================================
-- 2. Member Awards & Previous Officer History (Admin-managed, Member-visible)
-- ============================================================================
create table if not exists public.member_awards (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  term text not null default '',
  description text not null default '',
  awarded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_member_awards_profile
  on public.member_awards (profile_id, created_at desc);

alter table public.member_awards enable row level security;

drop policy if exists "Members can view member awards" on public.member_awards;
create policy "Members can view member awards"
  on public.member_awards for select
  to authenticated
  using (
    profile_id = private.current_profile_id()
    or private.is_hkn_member()
    or private.can_manage_members()
  );

drop policy if exists "Member managers can manage member awards" on public.member_awards;
create policy "Member managers can manage member awards"
  on public.member_awards for all
  to authenticated
  using (private.can_manage_members())
  with check (private.can_manage_members());

create table if not exists public.member_officer_history (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role_title text not null,
  term text not null default '',
  notes text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_member_officer_history_profile
  on public.member_officer_history (profile_id, created_at desc);

alter table public.member_officer_history enable row level security;

drop policy if exists "Members can view member officer history" on public.member_officer_history;
create policy "Members can view member officer history"
  on public.member_officer_history for select
  to authenticated
  using (
    profile_id = private.current_profile_id()
    or private.is_hkn_member()
    or private.can_manage_members()
  );

drop policy if exists "Member managers can manage member officer history" on public.member_officer_history;
create policy "Member managers can manage member officer history"
  on public.member_officer_history for all
  to authenticated
  using (private.can_manage_members())
  with check (private.can_manage_members());

-- ============================================================================
-- 3. General Polls / Chapter Votes (Strictly Unlinked Secret Ballot)
-- ============================================================================
create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  poll_type text not null default 'general'
    check (poll_type in ('general', 'bylaws', 'budget', 'other')),
  status text not null default 'draft'
    check (status in ('draft', 'open', 'closed')),
  eligibility text not null default 'active_members'
    check (eligibility in ('active_members', 'all_hkn', 'officers_only', 'all_umich')),
  allow_abstain boolean not null default true,
  results_visibility text not null default 'percentages_and_counts'
    check (results_visibility in ('percentages_only', 'percentages_and_counts', 'winner_only')),
  show_results_while_open boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  opened_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_polls_status_created
  on public.polls (status, created_at desc);

alter table public.polls enable row level security;

drop policy if exists "Members can view non-draft polls" on public.polls;
create policy "Members can view non-draft polls"
  on public.polls for select
  to authenticated
  using (
    private.can_manage_elections()
    or (
      status <> 'draft'
      and (
        eligibility = 'all_umich'
        or private.is_hkn_member()
      )
    )
  );

drop policy if exists "Election managers can manage polls" on public.polls;
create policy "Election managers can manage polls"
  on public.polls for all
  to authenticated
  using (private.can_manage_elections())
  with check (private.can_manage_elections());

create table if not exists public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  label text not null,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_poll_options_poll
  on public.poll_options (poll_id, sort_order);

alter table public.poll_options enable row level security;

drop policy if exists "Members can view options for visible polls" on public.poll_options;
create policy "Members can view options for visible polls"
  on public.poll_options for select
  to authenticated
  using (
    private.can_manage_elections()
    or exists (
      select 1
      from public.polls p
      where p.id = poll_options.poll_id
        and p.status <> 'draft'
        and (p.eligibility = 'all_umich' or private.is_hkn_member())
    )
  );

drop policy if exists "Election managers can manage poll options" on public.poll_options;
create policy "Election managers can manage poll options"
  on public.poll_options for all
  to authenticated
  using (private.can_manage_elections())
  with check (private.can_manage_elections());

create table if not exists public.poll_voter_receipts (
  poll_id uuid not null references public.polls (id) on delete cascade,
  voter_profile_id uuid not null references public.profiles (id) on delete cascade,
  voted_at timestamptz not null default now(),
  primary key (poll_id, voter_profile_id)
);

alter table public.poll_voter_receipts enable row level security;

drop policy if exists "Voters can view own poll receipts" on public.poll_voter_receipts;
create policy "Voters can view own poll receipts"
  on public.poll_voter_receipts for select
  to authenticated
  using (
    voter_profile_id = private.current_profile_id()
    or private.can_manage_elections()
  );

-- Anonymous ballot table: ZERO voter_profile_id, ZERO timestamp, ZERO direct access
create table if not exists public.poll_ballots (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls (id) on delete cascade,
  option_id uuid references public.poll_options (id) on delete cascade,
  is_abstain boolean not null default false,
  check (
    (is_abstain = true and option_id is null)
    or (is_abstain = false and option_id is not null)
  )
);

create index if not exists idx_poll_ballots_poll
  on public.poll_ballots (poll_id);

alter table public.poll_ballots enable row level security;

-- Atomic secret-ballot casting RPC for general polls
create or replace function public.cast_poll_ballot(
  p_poll_id uuid,
  p_option_id uuid default null,
  p_abstain boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_poll public.polls%rowtype;
  v_eligible boolean := false;
begin
  select *
  into v_profile
  from public.profiles
  where auth_user_id = (select auth.uid())
  limit 1;

  if v_profile.id is null then
    raise exception 'Sign in required to vote.';
  end if;

  select *
  into v_poll
  from public.polls
  where id = p_poll_id;

  if v_poll.id is null then
    raise exception 'Poll not found.';
  end if;

  if v_poll.status <> 'open' then
    raise exception 'Voting is not currently open for this poll.';
  end if;

  if v_poll.eligibility = 'active_members' then
    v_eligible := (v_profile.membership_status = 'active_member');
  elsif v_poll.eligibility = 'all_hkn' then
    v_eligible := (
      v_profile.membership_status in ('electee', 'active_member', 'inactive_member', 'alumni')
      or v_profile.is_officer = true
      or v_profile.is_advisor = true
    );
  elsif v_poll.eligibility = 'officers_only' then
    v_eligible := (v_profile.is_officer = true or v_profile.is_admin = true);
  elsif v_poll.eligibility = 'all_umich' then
    v_eligible := true;
  end if;

  if not v_eligible then
    raise exception 'Your membership status is not eligible to vote in this poll.';
  end if;

  if p_abstain then
    if not v_poll.allow_abstain then
      raise exception 'Abstaining is not enabled for this poll.';
    end if;
    if p_option_id is not null then
      raise exception 'Cannot select an option while abstaining.';
    end if;
  else
    if p_option_id is null then
      raise exception 'Select an option to vote.';
    end if;
    if not exists (
      select 1
      from public.poll_options o
      where o.id = p_option_id
        and o.poll_id = p_poll_id
    ) then
      raise exception 'Selected option does not belong to this poll.';
    end if;
  end if;

  begin
    insert into public.poll_voter_receipts (poll_id, voter_profile_id)
    values (p_poll_id, v_profile.id);
  exception
    when unique_violation then
      raise exception 'You have already voted in this poll.';
  end;

  insert into public.poll_ballots (poll_id, option_id, is_abstain)
  values (p_poll_id, case when p_abstain then null else p_option_id end, p_abstain);
end;
$$;

revoke all on function public.cast_poll_ballot(uuid, uuid, boolean) from public, anon;
grant execute on function public.cast_poll_ballot(uuid, uuid, boolean) to authenticated;

-- Anonymized tally RPC for general polls
create or replace function public.get_poll_tally(p_poll_id uuid)
returns table (
  option_id uuid,
  is_abstain boolean,
  vote_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_poll public.polls%rowtype;
  v_is_manager boolean;
begin
  select *
  into v_poll
  from public.polls
  where id = p_poll_id;

  if v_poll.id is null then
    return;
  end if;

  v_is_manager := private.can_manage_elections();

  if not v_is_manager then
    if v_poll.status = 'draft' then
      return;
    end if;
    if v_poll.eligibility <> 'all_umich' and not private.is_hkn_member() then
      return;
    end if;
    if v_poll.status <> 'closed' and not v_poll.show_results_while_open then
      return;
    end if;
  end if;

  return query
  select b.option_id, b.is_abstain, count(*)::bigint as vote_count
  from public.poll_ballots b
  where b.poll_id = p_poll_id
  group by b.option_id, b.is_abstain;
end;
$$;

revoke all on function public.get_poll_tally(uuid) from public, anon;
grant execute on function public.get_poll_tally(uuid) to authenticated;

-- ============================================================================
-- 4. dB Cafe Hours & Menu Tables (Publicly Readable, Editable by Content Editors)
-- ============================================================================
create table if not exists public.db_cafe_hours (
  id uuid primary key default gen_random_uuid(),
  day_label text not null,
  hours_text text not null,
  notes text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create index if not exists idx_db_cafe_hours_order
  on public.db_cafe_hours (sort_order);

alter table public.db_cafe_hours enable row level security;

drop policy if exists "Public can read active dB Cafe hours" on public.db_cafe_hours;
create policy "Public can read active dB Cafe hours"
  on public.db_cafe_hours for select
  to anon, authenticated
  using (is_active = true or private.can_edit_content());

drop policy if exists "Content editors can manage dB Cafe hours" on public.db_cafe_hours;
create policy "Content editors can manage dB Cafe hours"
  on public.db_cafe_hours for all
  to authenticated
  using (private.can_edit_content())
  with check (private.can_edit_content());

create table if not exists public.db_cafe_menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Snacks',
  price_cents integer not null check (price_cents >= 0),
  description text not null default '',
  in_stock boolean not null default true,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_db_cafe_menu_order
  on public.db_cafe_menu_items (category, sort_order);

alter table public.db_cafe_menu_items enable row level security;

drop policy if exists "Public can read active dB Cafe menu items" on public.db_cafe_menu_items;
create policy "Public can read active dB Cafe menu items"
  on public.db_cafe_menu_items for select
  to anon, authenticated
  using (is_active = true or private.can_edit_content());

drop policy if exists "Content editors can manage dB Cafe menu items" on public.db_cafe_menu_items;
create policy "Content editors can manage dB Cafe menu items"
  on public.db_cafe_menu_items for all
  to authenticated
  using (private.can_edit_content())
  with check (private.can_edit_content());

-- Seed default dB Cafe hours if empty
insert into public.db_cafe_hours (day_label, hours_text, notes, sort_order)
select * from (
  values
    ('Monday – Thursday', '10:00 AM – 4:00 PM', 'EECS Building North Campus Lounge', 1),
    ('Friday', '10:00 AM – 2:00 PM', 'Subject to exam week schedule', 2),
    ('Saturday – Sunday', 'Closed', '', 3)
) as seed(day_label, hours_text, notes, sort_order)
where not exists (select 1 from public.db_cafe_hours);

-- Seed starter dB Cafe menu items if empty
insert into public.db_cafe_menu_items (name, category, price_cents, description, sort_order)
select * from (
  values
    ('Drip Coffee', 'Coffee & Tea', 150, 'Freshly brewed medium roast', 1),
    ('Hot Tea', 'Coffee & Tea', 100, 'Assorted black, green, and herbal teas', 2),
    ('Hot Chocolate', 'Coffee & Tea', 150, 'Rich cocoa with optional marshmallows', 3),
    ('Sparkling Water / Soda', 'Cold Drinks', 125, 'Assorted chilled cans', 4),
    ('Energy Drink', 'Cold Drinks', 250, 'Assorted study fuel', 5),
    ('Granola Bar / Chips', 'Snacks', 100, 'Quick between-class snacks', 6),
    ('Instant Ramen / Cup Noodles', 'Meals', 200, 'Hot water available at counter', 7),
    ('Bagel with Cream Cheese', 'Meals', 250, 'Toasted to order', 8)
) as seed(name, category, price_cents, description, sort_order)
where not exists (select 1 from public.db_cafe_menu_items);
