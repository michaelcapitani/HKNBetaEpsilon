-- Phase 5A: Opt-In Corporate Résumé Book & Expiring Recruiter Share Links
-- Security design:
-- - Private Supabase Storage bucket `resumes` (`public = false`, PDF only, 5 MB max)
-- - RLS enabled on `member_resumes` and `recruiter_share_links`
-- - Recruiter access strictly gated by non-expired, non-revoked UUID token via SECURITY DEFINER RPCs
-- - Only members who explicitly set `opted_in = true` appear in the corporate resume book

-- 1. Non-exposed helper for resume book managers
create or replace function private.can_manage_resumes()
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
      and (p.is_admin = true or p.can_manage_resumes = true)
  );
$$;

revoke all on function private.can_manage_resumes() from public;
grant execute on function private.can_manage_resumes() to authenticated;

-- 2. Private Storage bucket `resumes`
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf'])
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "Members can manage own resume PDF" on storage.objects;
create policy "Members can manage own resume PDF"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Resume managers can read all resume PDFs" on storage.objects;
create policy "Resume managers can read all resume PDFs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'resumes'
    and private.can_manage_resumes()
  );

-- 3. Member Resumes metadata table
create table if not exists public.member_resumes (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  opted_in boolean not null default false,
  seeking_type text not null default 'internship'
    check (seeking_type in ('internship', 'full_time', 'coop', 'research', 'not_seeking')),
  focus_areas text[] not null default '{}',
  gpa_display text,
  updated_at timestamptz not null default now()
);

create index if not exists idx_member_resumes_opted_in on public.member_resumes (opted_in);

alter table public.member_resumes enable row level security;

drop policy if exists "Members can view and manage own resume record" on public.member_resumes;
create policy "Members can view and manage own resume record"
  on public.member_resumes for all
  to authenticated
  using (profile_id = private.current_profile_id())
  with check (profile_id = private.current_profile_id());

drop policy if exists "Resume managers can view all resume records" on public.member_resumes;
create policy "Resume managers can view all resume records"
  on public.member_resumes for select
  to authenticated
  using (private.can_manage_resumes());

-- 4. Expiring & Revocable Recruiter Share Links
create table if not exists public.recruiter_share_links (
  id uuid primary key default gen_random_uuid(),
  token uuid unique not null default gen_random_uuid(),
  company_name text not null,
  label text,
  created_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  filter_majors text[] not null default '{}',
  filter_seeking text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_recruiter_links_token on public.recruiter_share_links (token);

alter table public.recruiter_share_links enable row level security;

drop policy if exists "Resume managers can manage recruiter share links" on public.recruiter_share_links;
create policy "Resume managers can manage recruiter share links"
  on public.recruiter_share_links for all
  to authenticated
  using (private.can_manage_resumes())
  with check (private.can_manage_resumes());

-- 5. Token-authorized Recruiter Link metadata RPC (zero login required)
create or replace function public.get_recruiter_link_meta(p_token uuid)
returns table (
  id uuid,
  company_name text,
  label text,
  expires_at timestamptz,
  filter_majors text[],
  filter_seeking text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    l.id,
    l.company_name,
    l.label,
    l.expires_at,
    l.filter_majors,
    l.filter_seeking
  from public.recruiter_share_links l
  where l.token = p_token
    and l.revoked_at is null
    and l.expires_at > now()
  limit 1;
$$;

revoke all on function public.get_recruiter_link_meta(uuid) from public;
grant execute on function public.get_recruiter_link_meta(uuid) to anon, authenticated;

-- 6. Token-authorized Recruiter Resume Book RPC (only opted-in HKN members)
create or replace function public.get_recruiter_resume_book(p_token uuid)
returns table (
  profile_id uuid,
  full_name text,
  email text,
  major text,
  grad_term text,
  membership_status public.membership_status,
  linkedin_url text,
  github_url text,
  seeking_type text,
  focus_areas text[],
  gpa_display text,
  storage_path text,
  file_name text,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_link public.recruiter_share_links%rowtype;
begin
  select * into v_link
  from public.recruiter_share_links l
  where l.token = p_token
    and l.revoked_at is null
    and l.expires_at > now()
  limit 1;

  if v_link.id is null then
    return;
  end if;

  return query
  select
    r.profile_id,
    coalesce(nullif(trim(p.full_name), ''), p.uniqname, split_part(p.email, '@', 1)) as full_name,
    p.email,
    p.major,
    p.grad_term,
    p.membership_status,
    p.linkedin_url,
    p.github_url,
    r.seeking_type,
    r.focus_areas,
    r.gpa_display,
    r.storage_path,
    r.file_name,
    r.updated_at
  from public.member_resumes r
  join public.profiles p on p.id = r.profile_id
  where r.opted_in = true
    and (
      p.membership_status <> 'umich_user'
      or p.is_officer = true
      or p.is_admin = true
    )
    and (
      cardinality(v_link.filter_majors) = 0
      or p.major = any(v_link.filter_majors)
    )
    and (
      cardinality(v_link.filter_seeking) = 0
      or r.seeking_type = any(v_link.filter_seeking)
    )
  order by lower(coalesce(nullif(trim(p.full_name), ''), p.email)) asc;
end;
$$;

revoke all on function public.get_recruiter_resume_book(uuid) from public;
grant execute on function public.get_recruiter_resume_book(uuid) to anon, authenticated;
