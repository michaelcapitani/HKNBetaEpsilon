-- Electee / Member Requirement PDF Submissions (e.g., Electee Exam)
-- Security design:
-- - Private Supabase Storage bucket `requirement_submissions` (`public = false`, PDF only, 10 MB max)
-- - Members can upload/replace/delete/read their own PDFs under `<auth.uid()>/...`
-- - Roster viewers and progress managers can read all submitted PDFs and verify checklists

-- 1. Flag on requirement_categories indicating whether members can attach a PDF submission
alter table public.requirement_categories
  add column if not exists requires_pdf_upload boolean not null default false;

-- Auto-enable PDF upload on existing Electee Exam categories (idempotent)
update public.requirement_categories
set requires_pdf_upload = true
where lower(name) like '%exam%' or lower(slug) like '%exam%';

-- 2. Private Storage bucket `requirement_submissions`
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('requirement_submissions', 'requirement_submissions', false, 10485760, array['application/pdf'])
on conflict (id) do update
set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "Members can manage own requirement submission PDFs" on storage.objects;
create policy "Members can manage own requirement submission PDFs"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'requirement_submissions'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'requirement_submissions'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Officers can read requirement submission PDFs" on storage.objects;
create policy "Officers can read requirement submission PDFs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'requirement_submissions'
    and (private.is_roster_viewer() or private.can_manage_progress())
  );

-- 3. Metadata table for member PDF submissions per requirement category
create table if not exists public.requirement_submissions (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  requirement_category_id uuid not null references public.requirement_categories (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (semester_id, requirement_category_id, profile_id)
);

create index if not exists idx_req_submissions_semester_profile
  on public.requirement_submissions (semester_id, profile_id);

alter table public.requirement_submissions enable row level security;

drop policy if exists "Members can manage own requirement submissions" on public.requirement_submissions;
create policy "Members can manage own requirement submissions"
  on public.requirement_submissions for all
  to authenticated
  using (profile_id = private.current_profile_id())
  with check (profile_id = private.current_profile_id());

drop policy if exists "Officers can view all requirement submissions" on public.requirement_submissions;
create policy "Officers can view all requirement submissions"
  on public.requirement_submissions for select
  to authenticated
  using (private.is_roster_viewer() or private.can_manage_progress());
