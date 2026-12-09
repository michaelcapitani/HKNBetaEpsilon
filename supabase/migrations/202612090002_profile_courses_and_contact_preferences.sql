-- ============================================================================
-- Phase A: Enhanced Profile, EECS Classes Taken & Granular Open-to-Contact
-- Additive, idempotent migration:
--   1. Adds academic_stage, eecs_courses_taken, eecs_special_topics,
--      non_eecs_courses, contact_visibility, contact_topics, contact_methods
--      to public.profiles
--   2. Backfills existing profiles safely
--   3. Upgrades public.get_directory_members() to return new fields and
--      enforce per-channel granular contact_visibility + contact_methods
-- ============================================================================

alter table public.profiles
  add column if not exists academic_stage text not null default 'undergraduate',
  add column if not exists eecs_courses_taken text[] not null default '{}',
  add column if not exists eecs_special_topics jsonb not null default '[]'::jsonb,
  add column if not exists non_eecs_courses text[] not null default '{}',
  add column if not exists contact_visibility text not null default 'private',
  add column if not exists contact_topics text[] not null default '{}',
  add column if not exists contact_methods text[] not null default '{}';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_academic_stage_check'
  ) then
    alter table public.profiles
      add constraint profiles_academic_stage_check
      check (academic_stage in ('undergraduate', 'masters', 'phd', 'alumni'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_contact_visibility_check'
  ) then
    alter table public.profiles
      add constraint profiles_contact_visibility_check
      check (contact_visibility in ('private', 'officers_only', 'hkn_members', 'all_umich'));
  end if;
end $$;

-- Backfill academic_stage from existing membership_status & electee_level
update public.profiles
set academic_stage = case
  when membership_status = 'alumni' then 'alumni'
  when electee_level = 'grad' then 'masters'
  else 'undergraduate'
end
where academic_stage = 'undergraduate'
  and (membership_status = 'alumni' or electee_level = 'grad');

-- Backfill eecs_courses_taken from existing tutoring_courses where empty
update public.profiles
set eecs_courses_taken = tutoring_courses
where coalesce(array_length(eecs_courses_taken, 1), 0) = 0
  and coalesce(array_length(tutoring_courses, 1), 0) > 0;

-- Backfill granular contact_visibility & contact_methods from open_to_contact
update public.profiles
set
  contact_visibility = 'hkn_members',
  contact_methods = array['email', 'linkedin', 'github', 'website']::text[]
where open_to_contact = true
  and contact_visibility = 'private';

-- Upgrade public.get_directory_members() to include new profile fields and
-- enforce granular contact_visibility + contact_methods server-side
drop function if exists public.get_directory_members();

create function public.get_directory_members()
returns table (
  id uuid,
  full_name text,
  avatar_url text,
  membership_status public.membership_status,
  academic_stage text,
  is_officer boolean,
  officer_title text,
  officer_description text,
  is_advisor boolean,
  major text,
  grad_term text,
  initiation_term text,
  bio text,
  interests text[],
  eecs_courses_taken text[],
  eecs_special_topics jsonb,
  non_eecs_courses text[],
  tutoring_courses text[],
  open_to_contact boolean,
  contact_visibility text,
  contact_topics text[],
  contact_methods text[],
  email text,
  uniqname text,
  linkedin_url text,
  github_url text,
  website_url text,
  is_self boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_roster boolean := false;
  v_is_hkn boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_is_roster := private.is_roster_viewer();
  v_is_hkn := private.is_hkn_member();

  return query
  with enriched as (
    select
      p.*,
      (p.auth_user_id = v_uid) as row_is_self,
      (
        v_is_roster
        or p.auth_user_id = v_uid
        or p.contact_visibility = 'all_umich'
        or (v_is_hkn and p.contact_visibility = 'hkn_members')
      ) as can_contact,
      (
        v_is_roster
        or p.auth_user_id = v_uid
        or (
          (
            p.contact_visibility = 'all_umich'
            or (v_is_hkn and p.contact_visibility = 'hkn_members')
          )
          and (
            coalesce(array_length(p.contact_methods, 1), 0) = 0
            or 'email' = any(p.contact_methods)
          )
        )
      ) as show_email,
      (
        v_is_roster
        or p.auth_user_id = v_uid
        or (
          (
            p.contact_visibility = 'all_umich'
            or (v_is_hkn and p.contact_visibility = 'hkn_members')
          )
          and (
            coalesce(array_length(p.contact_methods, 1), 0) = 0
            or 'linkedin' = any(p.contact_methods)
          )
        )
      ) as show_linkedin,
      (
        v_is_roster
        or p.auth_user_id = v_uid
        or (
          (
            p.contact_visibility = 'all_umich'
            or (v_is_hkn and p.contact_visibility = 'hkn_members')
          )
          and (
            coalesce(array_length(p.contact_methods, 1), 0) = 0
            or 'github' = any(p.contact_methods)
          )
        )
      ) as show_github,
      (
        v_is_roster
        or p.auth_user_id = v_uid
        or (
          (
            p.contact_visibility = 'all_umich'
            or (v_is_hkn and p.contact_visibility = 'hkn_members')
          )
          and (
            coalesce(array_length(p.contact_methods, 1), 0) = 0
            or 'website' = any(p.contact_methods)
          )
        )
      ) as show_website
    from public.profiles p
    where p.membership_status in ('electee', 'active_member', 'inactive_member', 'alumni')
       or p.is_officer = true
       or p.is_advisor = true
  )
  select
    e.id,
    case
      when coalesce(trim(e.full_name), '') <> '' then e.full_name
      when e.uniqname is not null then e.uniqname
      else split_part(e.email, '@', 1)
    end as full_name,
    case when v_is_hkn or v_is_roster or e.contact_visibility = 'all_umich' then e.avatar_url else null end as avatar_url,
    e.membership_status,
    e.academic_stage,
    e.is_officer,
    e.officer_title,
    case when v_is_hkn or v_is_roster then e.officer_description else null end as officer_description,
    e.is_advisor,
    case when v_is_hkn or v_is_roster or e.contact_visibility = 'all_umich' then e.major else null end as major,
    case when v_is_hkn or v_is_roster then e.grad_term else null end as grad_term,
    case when v_is_hkn or v_is_roster then e.initiation_term else null end as initiation_term,
    case when v_is_hkn or v_is_roster or e.contact_visibility = 'all_umich' then e.bio else null end as bio,
    case when v_is_hkn or v_is_roster then e.interests else '{}'::text[] end as interests,
    case when v_is_hkn or v_is_roster then e.eecs_courses_taken else '{}'::text[] end as eecs_courses_taken,
    case when v_is_hkn or v_is_roster then e.eecs_special_topics else '[]'::jsonb end as eecs_special_topics,
    case when v_is_hkn or v_is_roster then e.non_eecs_courses else '{}'::text[] end as non_eecs_courses,
    case when v_is_hkn or v_is_roster then e.tutoring_courses else '{}'::text[] end as tutoring_courses,
    e.can_contact as open_to_contact,
    case when v_is_hkn or v_is_roster or e.row_is_self then e.contact_visibility else case when e.contact_visibility = 'all_umich' then 'all_umich' else 'private' end end as contact_visibility,
    case when e.can_contact then e.contact_topics else '{}'::text[] end as contact_topics,
    case when e.can_contact then e.contact_methods else '{}'::text[] end as contact_methods,
    case when e.show_email then e.email else null end as email,
    case when e.show_email then e.uniqname else null end as uniqname,
    case when e.show_linkedin then e.linkedin_url else null end as linkedin_url,
    case when e.show_github then e.github_url else null end as github_url,
    case when e.show_website then e.website_url else null end as website_url,
    e.row_is_self as is_self
  from enriched e
  order by
    e.is_officer desc,
    e.is_advisor desc,
    case e.membership_status
      when 'active_member' then 1
      when 'electee' then 2
      when 'inactive_member' then 3
      when 'alumni' then 4
      else 5
    end,
    lower(coalesce(nullif(trim(e.full_name), ''), e.email));
end;
$$;

revoke all on function public.get_directory_members() from public, anon;
grant execute on function public.get_directory_members() to authenticated;
