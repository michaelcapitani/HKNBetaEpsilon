-- IEEE-HKN Nationals Integration:
-- 1. Optional IEEE Member Number on profiles (for Induction Portal export)
-- 2. Nationals Activity Report tracking columns on events
-- 3. Semester-level Nationals Compliance Checklist table

alter table public.profiles
  add column if not exists ieee_member_number text;

alter table public.events
  add column if not exists nationals_reported_at timestamptz,
  add column if not exists nationals_reported_by uuid references public.profiles (id) on delete set null,
  add column if not exists nationals_report_notes text not null default '';

create index if not exists idx_events_nationals_reported
  on public.events (nationals_reported_at);

create table if not exists public.nationals_compliance_checks (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  milestone_key text not null
    check (
      milestone_key in (
        'officer_report',
        'induction_report',
        'activity_reports',
        'annual_report'
      )
    ),
  completed_at timestamptz,
  completed_by uuid references public.profiles (id) on delete set null,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  unique (semester_id, milestone_key)
);

create index if not exists idx_nationals_compliance_semester
  on public.nationals_compliance_checks (semester_id);

alter table public.nationals_compliance_checks enable row level security;

create or replace function private.can_manage_nationals()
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
        or p.is_advisor = true
      )
  );
$$;

revoke all on function private.can_manage_nationals() from public, anon;
grant execute on function private.can_manage_nationals() to authenticated;

drop policy if exists "Officers and advisors can view nationals compliance" on public.nationals_compliance_checks;
create policy "Officers and advisors can view nationals compliance"
  on public.nationals_compliance_checks for select
  to authenticated
  using (private.can_manage_nationals());

drop policy if exists "Officers and advisors can manage nationals compliance" on public.nationals_compliance_checks;
create policy "Officers and advisors can manage nationals compliance"
  on public.nationals_compliance_checks for all
  to authenticated
  using (private.can_manage_nationals())
  with check (private.can_manage_nationals());
