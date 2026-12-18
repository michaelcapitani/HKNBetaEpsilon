-- IEEE-HKN Beta Epsilon: Public & member website feedback / bug reports
-- Additive & idempotent.
-- RLS:
--   - anon & authenticated: INSERT only (cannot spoof another user's profile_id or pre-set status/emailed_at)
--   - officers & admins: SELECT and UPDATE (triage status)
--   - service_role: full CRUD grants for server actions and weekly digest cron

create table if not exists public.site_feedback (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('bug', 'feedback', 'feature')),
  message text not null check (char_length(btrim(message)) between 5 and 3000),
  page_url text check (page_url is null or char_length(page_url) <= 500),
  submitter_name text check (submitter_name is null or char_length(submitter_name) <= 120),
  submitter_email text check (
    submitter_email is null
    or (char_length(submitter_email) between 3 and 254 and submitter_email like '%_@_%')
  ),
  profile_id uuid references public.profiles(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved', 'dismissed')),
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_site_feedback_unemailed
  on public.site_feedback (created_at asc)
  where emailed_at is null;

create index if not exists idx_site_feedback_status_created
  on public.site_feedback (status, created_at desc);

alter table public.site_feedback enable row level security;

drop policy if exists "site_feedback_public_insert" on public.site_feedback;
create policy "site_feedback_public_insert"
  on public.site_feedback
  for insert
  to anon, authenticated
  with check (
    status = 'open'
    and emailed_at is null
    and (
      profile_id is null
      or exists (
        select 1
        from public.profiles p
        where p.id = profile_id
          and p.auth_user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "site_feedback_officer_select" on public.site_feedback;
create policy "site_feedback_officer_select"
  on public.site_feedback
  for select
  to authenticated
  using ((select private.is_officer_or_admin()));

drop policy if exists "site_feedback_officer_update" on public.site_feedback;
create policy "site_feedback_officer_update"
  on public.site_feedback
  for update
  to authenticated
  using ((select private.is_officer_or_admin()))
  with check ((select private.is_officer_or_admin()));

revoke all on public.site_feedback from anon, authenticated;
grant insert on public.site_feedback to anon, authenticated;
grant select, update on public.site_feedback to authenticated;
grant select, insert, update, delete on public.site_feedback to service_role;
