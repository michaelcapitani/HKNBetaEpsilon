-- Restore scoped authenticated SELECT policies on storage.objects for `public-assets`.
-- Migration 202612180001 dropped the broad public SELECT policy to disable anonymous
-- bucket listing, which left zero SELECT policies on `public-assets`. Because avatar
-- and CMS uploads use `upsert: true`, PostgreSQL requires a matching SELECT policy
-- during INSERT ... ON CONFLICT / RETURNING; without it, non-admin and admin uploads
-- fail with: "new row violates row-level security policy".
--
-- Keeping these policies scoped to `authenticated` (own avatar folder or content
-- editors) preserves public direct URL access while keeping anonymous bucket listing
-- disabled.

drop policy if exists "Users can read own avatar" on storage.objects;
create policy "Users can read own avatar"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'public-assets'
    and (storage.foldername(name))[1] = 'avatars'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "Content editors can read public-assets" on storage.objects;
create policy "Content editors can read public-assets"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'public-assets'
    and private.can_edit_content()
  );
