-- Fix anon SELECT policies on db_cafe_hours & db_cafe_menu_items so anon never evaluates private.* functions
-- and explicitly grant execute on new private.* helpers to authenticated only.

revoke all on function private.can_manage_db_cafe() from public, anon;
grant execute on function private.can_manage_db_cafe() to authenticated;

revoke all on function private.has_active_db_cafe_shift() from public, anon;
grant execute on function private.has_active_db_cafe_shift() to authenticated;

revoke all on function private.can_use_db_cafe_register() from public, anon;
grant execute on function private.can_use_db_cafe_register() to authenticated;

revoke all on function private.can_manage_photocomp() from public, anon;
grant execute on function private.can_manage_photocomp() to authenticated;

-- db_cafe_hours: separate public anon policy from authenticated editor/manager policy
drop policy if exists "Public can read active dB Cafe hours" on public.db_cafe_hours;
create policy "Public can read active dB Cafe hours"
  on public.db_cafe_hours for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Editors can read all dB Cafe hours" on public.db_cafe_hours;
create policy "Editors can read all dB Cafe hours"
  on public.db_cafe_hours for select
  to authenticated
  using (private.can_edit_content() or private.can_manage_db_cafe());

-- db_cafe_menu_items: separate public anon policy from authenticated register/editor/manager policy
drop policy if exists "Public can read active dB Cafe menu items" on public.db_cafe_menu_items;
create policy "Public can read active dB Cafe menu items"
  on public.db_cafe_menu_items for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Operators can read all dB Cafe menu items" on public.db_cafe_menu_items;
create policy "Operators can read all dB Cafe menu items"
  on public.db_cafe_menu_items for select
  to authenticated
  using (private.can_edit_content() or private.can_use_db_cafe_register());
