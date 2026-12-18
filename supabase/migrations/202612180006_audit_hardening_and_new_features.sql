-- IEEE-HKN Beta Epsilon: Audit Hardening & Wave 1 Feature Schema
-- Additive & idempotent migration.

-- =============================================================================
-- 1. P0 Reimbursement Receipt IDOR, Member Withdraw & Treasurer/Admin Helper
-- =============================================================================

create or replace function private.is_treasurer_or_admin()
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
        or (
          p.is_officer = true
          and (
            lower(coalesce(p.officer_title, '')) ~ '(treasurer|finance|president|vice president)'
            or not exists (
              select 1
              from public.profiles t
              where t.is_officer = true
                and lower(coalesce(t.officer_title, '')) like '%treasurer%'
            )
          )
        )
      )
  );
$$;

revoke all on function private.is_treasurer_or_admin() from public;
grant execute on function private.is_treasurer_or_admin() to authenticated;

-- Allow 'withdrawn' status on reimbursement_requests
alter table public.reimbursement_requests
  drop constraint if exists reimbursement_requests_status_check;

alter table public.reimbursement_requests
  add constraint reimbursement_requests_status_check
  check (status in ('submitted', 'approved', 'paid', 'rejected', 'withdrawn'));

-- Enforce receipt path ownership on member INSERT (prevent IDOR / traversal)
drop policy if exists "reimbursements_member_insert_own" on public.reimbursement_requests;
create policy "reimbursements_member_insert_own"
  on public.reimbursement_requests
  for insert
  to authenticated
  with check (
    (select private.is_hkn_member())
    and status = 'submitted'
    and emailed_at is null
    and reviewer_id is null
    and reviewed_at is null
    and paid_at is null
    and (
      receipt_path is null
      or (
        receipt_path like ('receipts/' || (select auth.uid())::text || '/%')
        and receipt_path not like '%..%'
      )
    )
    and exists (
      select 1
      from public.profiles p
      where p.id = requester_id
        and p.auth_user_id = (select auth.uid())
    )
  );

-- Allow requester to withdraw their own 'submitted' reimbursement request
drop policy if exists "reimbursements_member_withdraw_own" on public.reimbursement_requests;
create policy "reimbursements_member_withdraw_own"
  on public.reimbursement_requests
  for update
  to authenticated
  using (
    status = 'submitted'
    and exists (
      select 1
      from public.profiles p
      where p.id = requester_id
        and p.auth_user_id = (select auth.uid())
    )
  )
  with check (
    status = 'withdrawn'
    and exists (
      select 1
      from public.profiles p
      where p.id = requester_id
        and p.auth_user_id = (select auth.uid())
    )
  );

-- Restrict finance write policies to treasurer/finance/pres/vp or admin
-- (SELECT policies remain open to all officers & admins via is_officer_or_admin())
drop policy if exists "finance_budgets_officer_insert" on public.finance_budgets;
create policy "finance_budgets_officer_insert"
  on public.finance_budgets
  for insert
  to authenticated
  with check ((select private.is_treasurer_or_admin()));

drop policy if exists "finance_budgets_officer_update" on public.finance_budgets;
create policy "finance_budgets_officer_update"
  on public.finance_budgets
  for update
  to authenticated
  using ((select private.is_treasurer_or_admin()))
  with check ((select private.is_treasurer_or_admin()));

drop policy if exists "finance_transactions_officer_insert" on public.finance_transactions;
create policy "finance_transactions_officer_insert"
  on public.finance_transactions
  for insert
  to authenticated
  with check ((select private.is_treasurer_or_admin()));

drop policy if exists "finance_transactions_officer_update" on public.finance_transactions;
create policy "finance_transactions_officer_update"
  on public.finance_transactions
  for update
  to authenticated
  using ((select private.is_treasurer_or_admin()))
  with check ((select private.is_treasurer_or_admin()));

drop policy if exists "reimbursements_officer_update_all" on public.reimbursement_requests;
create policy "reimbursements_officer_update_all"
  on public.reimbursement_requests
  for update
  to authenticated
  using ((select private.is_treasurer_or_admin()))
  with check ((select private.is_treasurer_or_admin()));

-- Allow members to delete their own receipts or admins to delete any receipt
drop policy if exists "Members or admins can delete reimbursement receipts" on storage.objects;
create policy "Members or admins can delete reimbursement receipts"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'reimbursement-receipts'
    and (
      (select private.is_admin())
      or (
        (storage.foldername(name))[1] = 'receipts'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
    )
  );

-- =============================================================================
-- 2. Feature #2 — Electee Invitations
-- =============================================================================

create table if not exists public.electee_invitations (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid references public.semesters(id) on delete cascade,
  email text not null,
  full_name text,
  degree_track text not null default 'undergrad' check (degree_track in ('undergrad', 'grad')),
  invite_token text not null unique,
  status text not null default 'invited' check (status in ('invited', 'opened', 'account_created', 'requested', 'approved')),
  invited_by uuid references public.profiles(id) on delete set null,
  invited_at timestamptz not null default now(),
  opened_at timestamptz,
  last_reminded_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (semester_id, email)
);

create index if not exists idx_electee_invitations_semester
  on public.electee_invitations (semester_id, status);

create index if not exists idx_electee_invitations_email
  on public.electee_invitations (lower(email));

alter table public.electee_invitations enable row level security;

drop policy if exists "electee_invitations_officer_all" on public.electee_invitations;
create policy "electee_invitations_officer_all"
  on public.electee_invitations
  for all
  to authenticated
  using ((select private.is_officer_or_admin()))
  with check ((select private.is_officer_or_admin()));

revoke all on public.electee_invitations from anon, authenticated;
grant select, insert, update, delete on public.electee_invitations to authenticated;
grant select, insert, update, delete on public.electee_invitations to service_role;

-- =============================================================================
-- 3. Feature #3 — Professor of the Year Awards & chapter_awards extensions
-- =============================================================================

alter table public.chapter_awards
  add column if not exists story_url text,
  add column if not exists display_order integer not null default 0;

create table if not exists public.professor_of_the_year_awards (
  id uuid primary key default gen_random_uuid(),
  academic_year text not null,
  professor_name text not null,
  department text,
  citation text,
  story_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (academic_year, professor_name)
);

create index if not exists idx_prof_awards_year_sort
  on public.professor_of_the_year_awards (academic_year desc, sort_order asc);

alter table public.professor_of_the_year_awards enable row level security;

drop policy if exists "Public can read professor of the year awards" on public.professor_of_the_year_awards;
create policy "Public can read professor of the year awards"
  on public.professor_of_the_year_awards
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Editors and officers can manage professor of the year awards" on public.professor_of_the_year_awards;
create policy "Editors and officers can manage professor of the year awards"
  on public.professor_of_the_year_awards
  for all
  to authenticated
  using ((select private.can_edit_content()) or (select private.is_officer_or_admin()))
  with check ((select private.can_edit_content()) or (select private.is_officer_or_admin()));

revoke all on public.professor_of_the_year_awards from anon, authenticated;
grant select on public.professor_of_the_year_awards to anon, authenticated;
grant insert, update, delete on public.professor_of_the_year_awards to authenticated;
grant select, insert, update, delete on public.professor_of_the_year_awards to service_role;

-- Seed existing Professor of the Year archive from src/app/awards/page.tsx
insert into public.professor_of_the_year_awards (
  academic_year, professor_name, department, story_url, sort_order
)
values
  ('2026', 'David Wentzloff', 'ECE', 'https://ece.engin.umich.edu/stories/david-wentzloff-voted-2026-hkn-professor-of-the-year-in-ece', 1),
  ('2026', 'Marcus Darden', 'CSE', 'https://cse.engin.umich.edu/stories/marcus-darden-voted-2026-hkn-professor-of-the-year-in-cse', 2),
  ('2025', 'Leland Pierce', 'ECE', 'https://ece.engin.umich.edu/stories/leland-pierce-receives-2025-hkn-professor-of-the-year-award-for-ece', 3),
  ('2025', 'Mark Brehob', 'CSE', 'https://cse.engin.umich.edu/stories/mark-brehob-voted-2025-hkn-professor-of-the-year-in-cse', 4),
  ('2024', 'Stéphane Lafortune', 'ECE', 'https://ece.engin.umich.edu/stories/stephane-lafortune-voted-2024-hkn-professor-of-the-year', 5),
  ('2024', 'James Juett', 'CSE', 'https://cse.engin.umich.edu/stories/james-juett-voted-2024-hkn-professor-of-the-year', 6),
  ('2023', 'Peter Seiler', 'ECE', 'https://ece.engin.umich.edu/stories/peter-seiler-voted-2023-hkn-professor-of-the-year', 7),
  ('2023', 'Andrew DeOrio', 'CSE', 'https://cse.engin.umich.edu/stories/andrew-deorio-voted-2023-hkn-professor-of-the-year-in-cse', 8),
  ('2022', 'Jeffrey Fessler', 'ECE', 'https://ece.engin.umich.edu/stories/jeffrey-fessler-voted-2022-hkn-professor-of-the-year-for-ece', 9),
  ('2022', 'David Paoletti', 'CSE', 'https://cse.engin.umich.edu/stories/david-paoletti-voted-2022-hkn-professor-of-the-year-in-cse', 10),
  ('2021', 'Sandeep Pradhan', 'ECE', 'https://ece.engin.umich.edu/stories/sandeep-pradhan-named-eces-2021-hkn-professor-of-the-year', 11),
  ('2021', 'Jonathan Beaumont', 'CSE', 'https://cse.engin.umich.edu/stories/jonathan-beaumont-named-cses-hkn-professor-of-the-year', 12),
  ('2020', 'Fred Terry', 'ECE', 'https://ece.engin.umich.edu/stories/prof-fred-terry-voted-2020-hkn-professor-of-the-year-in-ece', 13),
  ('2020', 'Westley Weimer', 'CSE', 'https://cse.engin.umich.edu/stories/westley-weimer-voted-2020-hkn-professor-of-the-year-in-cse', 14),
  ('2019', 'Stéphane Lafortune', 'ECE', 'https://ece.engin.umich.edu/stories/stephane-lafortune-voted-hkn-2019-professor-of-the-year-in-ece', 15),
  ('2019', 'Peter Chen', 'CSE', 'https://cse.engin.umich.edu/stories/peter-chen-voted-2019-hkn-professor-of-the-year-in-cse', 16),
  ('2018', 'Fawwaz Ulaby', 'ECE', 'https://ece.engin.umich.edu/stories/fawwaz-ulaby-voted-2018-hkn-ece-professor-of-the-year', 17),
  ('2018', 'Andrew DeOrio', 'CSE', 'https://cse.engin.umich.edu/stories/andrew-deorio-voted-hkn-professor-of-the-year-for-cse', 18),
  ('2017', 'Parag Deotare', 'ECE', 'https://ece.engin.umich.edu/stories/parag-deotare-voted-hkn-professor-of-the-year-for-ece', 19),
  ('2017', 'James Juett', 'CSE', 'https://cse.engin.umich.edu/stories/james-juett-voted-hkn-professor-of-the-year-for-cse', 20),
  ('2016', 'Jeffrey Fessler', 'ECE', 'https://ece.engin.umich.edu/stories/jeff-fessler-voted-hkn-professor-of-the-year-for-ece', 21),
  ('2016', 'Marcus Darden', 'CSE', 'https://cse.engin.umich.edu/stories/marcus-darden-voted-hkn-professor-of-the-year-for-cse', 22)
on conflict (academic_year, professor_name) do nothing;

-- =============================================================================
-- 4. Feature #5 — dB Cafe Restock Fields
-- Note: The actual table in this repository is public.db_cafe_menu_items.
-- =============================================================================

alter table public.db_cafe_menu_items
  add column if not exists par_level integer not null default 5 check (par_level >= 0),
  add column if not exists unit_cost_cents integer check (unit_cost_cents is null or unit_cost_cents >= 0);

-- =============================================================================
-- 5. Feature #8 — Recruiter Share Link Analytics Events
-- =============================================================================

create table if not exists public.recruiter_link_events (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.recruiter_share_links(id) on delete cascade,
  event_type text not null check (event_type in ('view', 'download_single', 'download_zip')),
  profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_recruiter_link_events_link_created
  on public.recruiter_link_events (link_id, created_at desc);

alter table public.recruiter_link_events enable row level security;

drop policy if exists "recruiter_link_events_officer_select" on public.recruiter_link_events;
create policy "recruiter_link_events_officer_select"
  on public.recruiter_link_events
  for select
  to authenticated
  using ((select private.is_officer_or_admin()));

revoke all on public.recruiter_link_events from anon, authenticated;
grant select on public.recruiter_link_events to authenticated;
grant select, insert, update, delete on public.recruiter_link_events to service_role;

-- =============================================================================
-- 6. Feature #9 — User Notifications & Profile Email Preferences
-- =============================================================================

alter table public.profiles
  add column if not exists email_prefs jsonb not null
  default '{"reimbursements":true,"requirements":true,"events":true,"elections":true,"announcements":true}'::jsonb;

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_notifications_user_created
  on public.user_notifications (user_id, created_at desc);

create index if not exists idx_user_notifications_unread
  on public.user_notifications (user_id)
  where read_at is null;

alter table public.user_notifications enable row level security;

drop policy if exists "user_notifications_select_own" on public.user_notifications;
create policy "user_notifications_select_own"
  on public.user_notifications
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = user_id
        and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "user_notifications_update_own" on public.user_notifications;
create policy "user_notifications_update_own"
  on public.user_notifications
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = user_id
        and p.auth_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = user_id
        and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "user_notifications_officer_insert" on public.user_notifications;
create policy "user_notifications_officer_insert"
  on public.user_notifications
  for insert
  to authenticated
  with check ((select private.is_officer_or_admin()));

revoke all on public.user_notifications from anon, authenticated;
grant select, insert, update on public.user_notifications to authenticated;
grant select, insert, update, delete on public.user_notifications to service_role;

-- =============================================================================
-- 7. Feature #10 — Tutoring Student Sign-Up Queue Status
-- =============================================================================

alter table public.tutoring_student_signups
  add column if not exists queue_status text not null default 'scheduled'
    check (queue_status in ('scheduled', 'waiting', 'in_session', 'completed', 'cancelled')),
  add column if not exists checked_in_at timestamptz,
  add column if not exists completed_at timestamptz;
