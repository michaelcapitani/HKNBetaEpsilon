-- Custom Award Tracks (e.g., Exemplary Member) + Semester Deletion Policy
-- Security design:
-- - RLS enabled on public.award_tracks (public read, progress/content managers write)
-- - Allow progress managers to delete non-active semesters

-- 1. Allow requirement_categories.track to support base tracks AND custom award tracks (`award:<slug>`)
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.requirement_categories'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%track%'
  loop
    execute format('alter table public.requirement_categories drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.requirement_categories
  add constraint requirement_categories_track_check
  check (
    track in ('electee_undergrad', 'electee_grad', 'active_member')
    or track like 'award:%'
  );

-- 2. Custom Award Tracks table (scoped per semester)
create table if not exists public.award_tracks (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters (id) on delete cascade,
  slug text not null,
  name text not null,
  description text not null default '',
  applies_to_tracks text[] not null default array['electee_undergrad', 'electee_grad', 'active_member'],
  requires_base_completion boolean not null default true,
  sort_order integer not null default 1,
  created_at timestamptz not null default now(),
  unique (semester_id, slug)
);

create index if not exists idx_award_tracks_semester
  on public.award_tracks (semester_id, sort_order);

alter table public.award_tracks enable row level security;

drop policy if exists "Public can view award tracks" on public.award_tracks;
create policy "Public can view award tracks"
  on public.award_tracks for select
  to anon, authenticated
  using (true);

drop policy if exists "Progress managers can manage award tracks" on public.award_tracks;
create policy "Progress managers can manage award tracks"
  on public.award_tracks for all
  to authenticated
  using (private.can_manage_progress() or private.is_content_editor())
  with check (private.can_manage_progress() or private.is_content_editor());

-- 3. Allow progress managers / content editors to delete semesters
drop policy if exists "Progress managers can delete semesters" on public.semesters;
create policy "Progress managers can delete semesters"
  on public.semesters for delete
  to authenticated
  using (private.can_manage_progress() or private.is_content_editor());
