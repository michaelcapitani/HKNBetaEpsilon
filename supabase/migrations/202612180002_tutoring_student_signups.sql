-- HKN Advising & Peer Tutoring: student (non-member) sign-ups for tutoring shifts.
-- Additive & idempotent. Anyone may INSERT; only HKN members/officers may SELECT;
-- only officers/admins may DELETE. No public SELECT (protects student emails/notes).

create table if not exists public.tutoring_student_signups (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references public.event_shifts(id) on delete cascade,
  student_name text not null check (char_length(btrim(student_name)) between 1 and 120),
  student_email text not null check (char_length(student_email) between 3 and 254 and student_email like '%_@_%'),
  preferred_advisor_name text check (preferred_advisor_name is null or char_length(preferred_advisor_name) <= 120),
  course_or_topic text check (course_or_topic is null or char_length(course_or_topic) <= 200),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create unique index if not exists tutoring_student_signups_shift_email_uniq
  on public.tutoring_student_signups (shift_id, lower(student_email));

create index if not exists tutoring_student_signups_shift_idx
  on public.tutoring_student_signups (shift_id);

alter table public.tutoring_student_signups enable row level security;

create or replace function private.is_officer_or_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.auth_user_id = (select auth.uid())
      and (p.is_admin = true or p.is_officer = true)
  );
$$;

revoke all on function private.is_officer_or_admin() from public;
grant execute on function private.is_officer_or_admin() to authenticated;

drop policy if exists "tutoring_signups_public_insert" on public.tutoring_student_signups;
create policy "tutoring_signups_public_insert"
  on public.tutoring_student_signups
  for insert
  to anon, authenticated
  with check (
    exists (
      select 1
      from public.event_shifts s
      join public.events e on e.id = s.event_id
      where s.id = shift_id
        and e.event_type = 'tutoring'
        and e.is_published = true
        and e.visibility = 'public'
    )
  );

drop policy if exists "tutoring_signups_hkn_select" on public.tutoring_student_signups;
create policy "tutoring_signups_hkn_select"
  on public.tutoring_student_signups
  for select
  to authenticated
  using ((select private.is_hkn_member()));

drop policy if exists "tutoring_signups_officer_delete" on public.tutoring_student_signups;
create policy "tutoring_signups_officer_delete"
  on public.tutoring_student_signups
  for delete
  to authenticated
  using ((select private.is_officer_or_admin()));

revoke all on public.tutoring_student_signups from anon, authenticated;
grant insert on public.tutoring_student_signups to anon, authenticated;
grant select, delete on public.tutoring_student_signups to authenticated;
