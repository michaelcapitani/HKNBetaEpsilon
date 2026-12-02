-- Phase 4: Activity Tracking, Manual Checklists, Ad-Hoc Officer Credits & Progress Matrix
-- Security design:
-- - RLS enabled on every public table
-- - Uses `TO authenticated` + non-exposed `private` SECURITY DEFINER helpers (`SET search_path = ''`)
-- - Members can read their own progress records; officers/roster viewers can read all;
--   Admins / can_manage_members / can_approve_any_attendance can write manual checklists & ad-hoc credits

-- 1. Allow 'checklist' unit on public.requirement_categories (for Dues, Interview, Forms, etc.)
alter table public.requirement_categories
  drop constraint if exists requirement_categories_unit_check;

alter table public.requirement_categories
  add constraint requirement_categories_unit_check
  check (unit in ('hours', 'events', 'points', 'checklist'));

-- 2. Non-exposed helper for progress write authorization
create or replace function private.can_manage_progress()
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
        or p.can_manage_members = true
        or p.can_approve_any_attendance = true
      )
  );
$$;

revoke all on function private.can_manage_progress() from public;
grant execute on function private.can_manage_progress() to authenticated;

-- 3. Manual Requirement Checklists (e.g. Dues Paid, Electee Interview, Signed Agreement)
create table if not exists public.manual_requirement_checks (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  requirement_category_id uuid not null references public.requirement_categories (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  completed boolean not null default true,
  completed_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz not null default now(),
  notes text,
  unique (semester_id, requirement_category_id, profile_id)
);

create index if not exists idx_manual_checks_semester_profile
  on public.manual_requirement_checks (semester_id, profile_id);

alter table public.manual_requirement_checks enable row level security;

drop policy if exists "Members can view own manual checks" on public.manual_requirement_checks;
create policy "Members can view own manual checks"
  on public.manual_requirement_checks for select
  to authenticated
  using (profile_id = private.current_profile_id());

drop policy if exists "Roster viewers can view all manual checks" on public.manual_requirement_checks;
create policy "Roster viewers can view all manual checks"
  on public.manual_requirement_checks for select
  to authenticated
  using (private.is_roster_viewer());

drop policy if exists "Progress managers can manage manual checks" on public.manual_requirement_checks;
create policy "Progress managers can manage manual checks"
  on public.manual_requirement_checks for all
  to authenticated
  using (private.can_manage_progress())
  with check (private.can_manage_progress());

-- 4. Ad-Hoc Officer Credits (outside service hours, committee credit, adjustments)
create table if not exists public.adhoc_credits (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  requirement_category_id uuid not null references public.requirement_categories (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  credits numeric(6,2) not null,
  reason text not null,
  awarded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_adhoc_credits_semester_profile
  on public.adhoc_credits (semester_id, profile_id);

alter table public.adhoc_credits enable row level security;

drop policy if exists "Members can view own adhoc credits" on public.adhoc_credits;
create policy "Members can view own adhoc credits"
  on public.adhoc_credits for select
  to authenticated
  using (profile_id = private.current_profile_id());

drop policy if exists "Roster viewers can view all adhoc credits" on public.adhoc_credits;
create policy "Roster viewers can view all adhoc credits"
  on public.adhoc_credits for select
  to authenticated
  using (private.is_roster_viewer());

drop policy if exists "Progress managers can manage adhoc credits" on public.adhoc_credits;
create policy "Progress managers can manage adhoc credits"
  on public.adhoc_credits for all
  to authenticated
  using (private.can_manage_progress())
  with check (private.can_manage_progress());

-- 5. Allow progress managers (not just content editors) to manage semesters & requirement categories
drop policy if exists "Progress managers can insert semesters" on public.semesters;
create policy "Progress managers can insert semesters"
  on public.semesters for insert
  to authenticated
  with check (private.can_manage_progress());

drop policy if exists "Progress managers can update semesters" on public.semesters;
create policy "Progress managers can update semesters"
  on public.semesters for update
  to authenticated
  using (private.can_manage_progress())
  with check (private.can_manage_progress());

drop policy if exists "Progress managers can manage requirement categories" on public.requirement_categories;
create policy "Progress managers can manage requirement categories"
  on public.requirement_categories for all
  to authenticated
  using (private.can_manage_progress())
  with check (private.can_manage_progress());

-- 6. Seed starter manual checklist items for the active semester (idempotent)
do $$
declare
  v_sem_id uuid;
begin
  select id into v_sem_id from public.semesters where is_active = true limit 1;
  if v_sem_id is null then
    return;
  end if;

  insert into public.requirement_categories (
    semester_id, track, slug, name, description, unit, target_value, sort_order
  )
  values
    (v_sem_id, 'electee', 'electee-dues', 'Initiation Dues & Forms', 'Submit national IEEE-HKN initiation dues and chapter membership form.', 'checklist', 1, 90),
    (v_sem_id, 'electee', 'electee-interview', 'Electee Interview', 'Complete a 1-on-1 conversation with an active HKN officer.', 'checklist', 1, 95)
  on conflict (semester_id, track, slug) do nothing;
end $$;
