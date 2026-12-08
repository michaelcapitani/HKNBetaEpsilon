-- dB Cafe POS, Inventory Tracking, Revenue Analytics, Shift-Gated Register Access,
-- and Member Photocomp Rounds & Unlimited Multi-Photo Submissions

-- ============================================================================
-- 1. Profile Permission Flag & Event Type Extension
-- ============================================================================
alter table public.profiles
  add column if not exists can_manage_db_cafe boolean not null default false;

-- Allow 'db_cafe' as an explicit event_type for dB Cafe staffing shifts
alter table public.events
  drop constraint if exists events_event_type_check;

alter table public.events
  add constraint events_event_type_check
  check (
    event_type in (
      'general',
      'service',
      'professional',
      'social',
      'tutoring',
      'db_cafe',
      'electee'
    )
  );

-- ============================================================================
-- 2. Private Security Helper Functions (RLS + RPCs)
-- ============================================================================
create or replace function private.can_manage_db_cafe()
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
        or p.can_manage_db_cafe = true
      )
  );
$$;

create or replace function private.has_active_db_cafe_shift()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.event_registrations r
      on r.profile_id = p.id
      and r.rsvp_status = 'registered'
    join public.event_shifts s
      on s.id = r.shift_id
    join public.events e
      on e.id = s.event_id
    where p.auth_user_id = (select auth.uid())
      and (
        p.membership_status in ('electee', 'active_member', 'inactive_member', 'alumni')
        or p.is_officer = true
        or p.is_advisor = true
        or p.is_admin = true
      )
      and e.is_published = true
      and (
        e.event_type = 'db_cafe'
        or lower(e.title) like '%db cafe%'
        or lower(e.title) like '%db café%'
      )
      and s.end_time >= now() - interval '4 hours'
  );
$$;

create or replace function private.can_use_db_cafe_register()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_manage_db_cafe() or private.has_active_db_cafe_shift();
$$;

create or replace function private.can_manage_photocomp()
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
        or p.can_edit_content = true
      )
  );
$$;

-- ============================================================================
-- 3. dB Cafe Menu, Inventory & POS Schema
-- ============================================================================
alter table public.db_cafe_menu_items
  add column if not exists hkn_price_cents integer check (hkn_price_cents is null or hkn_price_cents >= 0),
  add column if not exists unit_cost_cents integer not null default 0 check (unit_cost_cents >= 0),
  add column if not exists stock_quantity integer not null default 0 check (stock_quantity >= 0),
  add column if not exists total_sold integer not null default 0 check (total_sold >= 0),
  add column if not exists barcodes text[] not null default '{}';

-- Update RLS policies on db_cafe_hours and db_cafe_menu_items so dB Cafe managers & officers can manage them
drop policy if exists "Public can read active dB Cafe hours" on public.db_cafe_hours;
create policy "Public can read active dB Cafe hours"
  on public.db_cafe_hours for select
  to anon, authenticated
  using (is_active = true or private.can_edit_content() or private.can_manage_db_cafe());

drop policy if exists "Content editors can manage dB Cafe hours" on public.db_cafe_hours;
create policy "Content editors can manage dB Cafe hours"
  on public.db_cafe_hours for all
  to authenticated
  using (private.can_edit_content() or private.can_manage_db_cafe())
  with check (private.can_edit_content() or private.can_manage_db_cafe());

drop policy if exists "Public can read active dB Cafe menu items" on public.db_cafe_menu_items;
create policy "Public can read active dB Cafe menu items"
  on public.db_cafe_menu_items for select
  to anon, authenticated
  using (
    is_active = true
    or private.can_edit_content()
    or private.can_use_db_cafe_register()
  );

drop policy if exists "Content editors can manage dB Cafe menu items" on public.db_cafe_menu_items;
create policy "Content editors can manage dB Cafe menu items"
  on public.db_cafe_menu_items for all
  to authenticated
  using (private.can_edit_content() or private.can_manage_db_cafe())
  with check (private.can_edit_content() or private.can_manage_db_cafe());

-- Replace legacy placeholder starter menu items with current dB Cafe lineup
update public.db_cafe_menu_items
set is_active = false
where name in (
  'Drip Coffee',
  'Hot Tea',
  'Hot Chocolate',
  'Sparkling Water / Soda',
  'Energy Drink',
  'Granola Bar / Chips',
  'Instant Ramen / Cup Noodles',
  'Bagel with Cream Cheese'
);

-- Seed/update current dB Cafe menu items & prices (idempotent by name)
insert into public.db_cafe_menu_items (
  name, category, price_cents, hkn_price_cents, description, in_stock, is_active, stock_quantity, sort_order
)
select v.name, v.category, v.price_cents, v.hkn_price_cents, v.description, true, true, v.stock_quantity, v.sort_order
from (
  values
    ('Kirkland Energy Drinks', 'Drinks', 200, null::integer, 'Cold caffeinated energy shots & drinks', 40, 1),
    ('Mini Sodas', 'Drinks', 150, 100, 'Assorted chilled mini cans', 25, 2),
    ('Protein Drinks', 'Drinks', 300, 250, 'Ready-to-drink chilled protein shakes', 16, 3),
    ('Tonkatsu Ramen', 'Hot Food', 400, 300, 'Hot water & chopsticks available at counter', 11, 4),
    ('Chips', 'Snacks', 100, null::integer, 'Assorted single-serve chip bags', 49, 5),
    ('Candy', 'Snacks', 200, null::integer, 'Assorted candy & chocolates', 26, 6),
    ('Chewy Granola Bars', 'Snacks', 100, null::integer, 'Quaker Chewy granola bars', 33, 7),
    ('Protein Bars', 'Snacks', 200, null::integer, 'High-protein study bars', 21, 8)
) as v(name, category, price_cents, hkn_price_cents, description, stock_quantity, sort_order)
where not exists (
  select 1 from public.db_cafe_menu_items m where lower(m.name) = lower(v.name)
);

-- Immutable POS & Inventory Activity Ledger
create table if not exists public.db_cafe_transactions (
  id uuid primary key default gen_random_uuid(),
  order_group_id uuid,
  transaction_type text not null
    check (transaction_type in ('sale', 'return', 'restock', 'adjustment', 'void')),
  menu_item_id uuid references public.db_cafe_menu_items (id) on delete set null,
  item_name text not null,
  quantity integer not null,
  unit_price_cents integer not null default 0,
  unit_cost_cents integer not null default 0,
  total_cents integer not null default 0,
  payment_method text not null default 'none'
    check (payment_method in ('cash', 'venmo', 'none')),
  price_tier text not null default 'standard'
    check (price_tier in ('standard', 'hkn', 'custom', 'none')),
  note text not null default '',
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_by_name text not null default '',
  voided_at timestamptz,
  voided_by uuid references public.profiles (id) on delete set null,
  void_of_transaction_id uuid references public.db_cafe_transactions (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_db_cafe_tx_created
  on public.db_cafe_transactions (created_at desc);

create index if not exists idx_db_cafe_tx_type_created
  on public.db_cafe_transactions (transaction_type, created_at desc);

create index if not exists idx_db_cafe_tx_item_created
  on public.db_cafe_transactions (menu_item_id, created_at desc);

create index if not exists idx_db_cafe_tx_payment_created
  on public.db_cafe_transactions (payment_method, created_at desc);

alter table public.db_cafe_transactions enable row level security;

drop policy if exists "Register users can view dB Cafe transactions" on public.db_cafe_transactions;
create policy "Register users can view dB Cafe transactions"
  on public.db_cafe_transactions for select
  to authenticated
  using (private.can_use_db_cafe_register());

-- Atomic POS Sale / Return RPC (usable by shift-signed-up HKN members + dB Cafe managers/officers/admins)
create or replace function public.record_db_cafe_order(
  p_items jsonb,
  p_payment_method text,
  p_is_return boolean default false,
  p_is_hkn_price boolean default false,
  p_note text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_order_group_id uuid := gen_random_uuid();
  v_entry jsonb;
  v_item public.db_cafe_menu_items%rowtype;
  v_qty integer;
  v_unit_price integer;
  v_expected_price integer;
  v_price_tier text;
  v_tx_type text;
  v_signed_qty integer;
  v_signed_total integer;
  v_next_stock integer;
begin
  if not private.can_use_db_cafe_register() then
    raise exception 'Register access requires an active/upcoming dB Cafe shift signup or dB Cafe manager permission.';
  end if;

  if p_payment_method not in ('cash', 'venmo') then
    raise exception 'Payment method must be cash or venmo.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must include at least one item.';
  end if;

  select *
  into v_profile
  from public.profiles
  where auth_user_id = (select auth.uid())
  limit 1;

  if v_profile.id is null then
    raise exception 'Authenticated profile not found.';
  end if;

  v_tx_type := case when p_is_return then 'return' else 'sale' end;

  for v_entry in select * from jsonb_array_elements(p_items)
  loop
    select *
    into v_item
    from public.db_cafe_menu_items
    where id = (v_entry->>'menu_item_id')::uuid
    for update;

    if v_item.id is null then
      raise exception 'Menu item not found.';
    end if;

    v_qty := greatest(1, coalesce((v_entry->>'quantity')::integer, 1));
    v_expected_price := case
      when p_is_hkn_price and v_item.hkn_price_cents is not null then v_item.hkn_price_cents
      else v_item.price_cents
    end;
    v_unit_price := greatest(0, coalesce((v_entry->>'unit_price_cents')::integer, v_expected_price));

    if v_unit_price <> v_expected_price then
      v_price_tier := 'custom';
    elsif p_is_hkn_price and v_item.hkn_price_cents is not null then
      v_price_tier := 'hkn';
    else
      v_price_tier := 'standard';
    end if;

    if p_is_return then
      v_signed_qty := -v_qty;
      v_signed_total := -(v_unit_price * v_qty);
      v_next_stock := v_item.stock_quantity + v_qty;
      update public.db_cafe_menu_items
      set
        stock_quantity = v_next_stock,
        in_stock = (v_next_stock > 0),
        total_sold = greatest(0, total_sold - v_qty),
        updated_at = now()
      where id = v_item.id;
    else
      v_signed_qty := v_qty;
      v_signed_total := v_unit_price * v_qty;
      v_next_stock := greatest(0, v_item.stock_quantity - v_qty);
      update public.db_cafe_menu_items
      set
        stock_quantity = v_next_stock,
        in_stock = (v_next_stock > 0),
        total_sold = total_sold + v_qty,
        updated_at = now()
      where id = v_item.id;
    end if;

    insert into public.db_cafe_transactions (
      order_group_id,
      transaction_type,
      menu_item_id,
      item_name,
      quantity,
      unit_price_cents,
      unit_cost_cents,
      total_cents,
      payment_method,
      price_tier,
      note,
      recorded_by,
      recorded_by_name
    ) values (
      v_order_group_id,
      v_tx_type,
      v_item.id,
      v_item.name,
      v_signed_qty,
      v_unit_price,
      v_item.unit_cost_cents,
      v_signed_total,
      p_payment_method,
      v_price_tier,
      coalesce(trim(p_note), ''),
      v_profile.id,
      coalesce(nullif(trim(v_profile.full_name), ''), v_profile.email)
    );
  end loop;

  return v_order_group_id;
end;
$$;

revoke all on function public.record_db_cafe_order(jsonb, text, boolean, boolean, text) from public, anon;
grant execute on function public.record_db_cafe_order(jsonb, text, boolean, boolean, text) to authenticated;

-- Atomic Inventory Restock / Set Count RPC (dB Cafe managers, officers, admins only)
create or replace function public.adjust_db_cafe_stock(
  p_adjustments jsonb,
  p_mode text default 'add',
  p_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_entry jsonb;
  v_item public.db_cafe_menu_items%rowtype;
  v_amount integer;
  v_delta integer;
  v_next_stock integer;
  v_tx_type text;
begin
  if not private.can_manage_db_cafe() then
    raise exception 'Stock management requires Officer, Admin, or dB Cafe Manager permission.';
  end if;

  if p_mode not in ('add', 'set') then
    raise exception 'Stock mode must be add or set.';
  end if;

  if p_adjustments is null or jsonb_typeof(p_adjustments) <> 'array' or jsonb_array_length(p_adjustments) = 0 then
    raise exception 'No stock adjustments provided.';
  end if;

  select *
  into v_profile
  from public.profiles
  where auth_user_id = (select auth.uid())
  limit 1;

  for v_entry in select * from jsonb_array_elements(p_adjustments)
  loop
    select *
    into v_item
    from public.db_cafe_menu_items
    where id = (v_entry->>'menu_item_id')::uuid
    for update;

    if v_item.id is null then
      raise exception 'Menu item not found.';
    end if;

    v_amount := greatest(0, coalesce((v_entry->>'quantity')::integer, 0));
    if p_mode = 'add' then
      if v_amount = 0 then
        continue;
      end if;
      v_next_stock := v_item.stock_quantity + v_amount;
      v_delta := v_amount;
      v_tx_type := 'restock';
    else
      v_next_stock := v_amount;
      v_delta := v_next_stock - v_item.stock_quantity;
      v_tx_type := 'adjustment';
    end if;

    update public.db_cafe_menu_items
    set
      stock_quantity = v_next_stock,
      in_stock = (v_next_stock > 0),
      updated_at = now()
    where id = v_item.id;

    insert into public.db_cafe_transactions (
      transaction_type,
      menu_item_id,
      item_name,
      quantity,
      unit_price_cents,
      unit_cost_cents,
      total_cents,
      payment_method,
      price_tier,
      note,
      recorded_by,
      recorded_by_name
    ) values (
      v_tx_type,
      v_item.id,
      v_item.name,
      v_delta,
      0,
      v_item.unit_cost_cents,
      0,
      'none',
      'none',
      coalesce(trim(p_note), ''),
      v_profile.id,
      coalesce(nullif(trim(v_profile.full_name), ''), v_profile.email)
    );
  end loop;
end;
$$;

revoke all on function public.adjust_db_cafe_stock(jsonb, text, text) from public, anon;
grant execute on function public.adjust_db_cafe_stock(jsonb, text, text) to authenticated;

-- Atomic Void Transaction RPC (dB Cafe managers, officers, admins only)
create or replace function public.void_db_cafe_transaction(
  p_transaction_id uuid,
  p_reason text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_tx public.db_cafe_transactions%rowtype;
  v_item public.db_cafe_menu_items%rowtype;
  v_next_stock integer;
begin
  if not private.can_manage_db_cafe() then
    raise exception 'Voiding transactions requires Officer, Admin, or dB Cafe Manager permission.';
  end if;

  select *
  into v_profile
  from public.profiles
  where auth_user_id = (select auth.uid())
  limit 1;

  select *
  into v_tx
  from public.db_cafe_transactions
  where id = p_transaction_id
  for update;

  if v_tx.id is null then
    raise exception 'Transaction not found.';
  end if;

  if v_tx.transaction_type not in ('sale', 'return') then
    raise exception 'Only sales and returns can be voided.';
  end if;

  if v_tx.voided_at is not null then
    raise exception 'Transaction is already voided.';
  end if;

  update public.db_cafe_transactions
  set
    voided_at = now(),
    voided_by = v_profile.id
  where id = v_tx.id;

  -- Reverse inventory & sold count if item still exists
  if v_tx.menu_item_id is not null then
    select *
    into v_item
    from public.db_cafe_menu_items
    where id = v_tx.menu_item_id
    for update;

    if v_item.id is not null then
      -- Sale had positive quantity (decremented stock); voiding restores stock
      -- Return had negative quantity (incremented stock); voiding decrements stock
      v_next_stock := greatest(0, v_item.stock_quantity + v_tx.quantity);
      update public.db_cafe_menu_items
      set
        stock_quantity = v_next_stock,
        in_stock = (v_next_stock > 0),
        total_sold = greatest(0, total_sold - v_tx.quantity),
        updated_at = now()
      where id = v_item.id;
    end if;
  end if;

  insert into public.db_cafe_transactions (
    order_group_id,
    transaction_type,
    menu_item_id,
    item_name,
    quantity,
    unit_price_cents,
    unit_cost_cents,
    total_cents,
    payment_method,
    price_tier,
    note,
    recorded_by,
    recorded_by_name,
    void_of_transaction_id
  ) values (
    v_tx.order_group_id,
    'void',
    v_tx.menu_item_id,
    v_tx.item_name,
    -v_tx.quantity,
    v_tx.unit_price_cents,
    v_tx.unit_cost_cents,
    -v_tx.total_cents,
    v_tx.payment_method,
    v_tx.price_tier,
    coalesce(nullif(trim(p_reason), ''), 'Voided previous ' || v_tx.transaction_type),
    v_profile.id,
    coalesce(nullif(trim(v_profile.full_name), ''), v_profile.email),
    v_tx.id
  );
end;
$$;

revoke all on function public.void_db_cafe_transaction(uuid, text) from public, anon;
grant execute on function public.void_db_cafe_transaction(uuid, text) to authenticated;

-- ============================================================================
-- 4. Photocomp (Member-Only Photo Submissions, Gallery & Officer Moderation)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'photocomp',
  'photocomp',
  false,
  15728640,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do nothing;

create table if not exists public.photocomp_rounds (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid references public.semesters (id) on delete set null,
  title text not null,
  description text not null default '',
  status text not null default 'open'
    check (status in ('draft', 'open', 'closed', 'archived')),
  max_photos_per_member integer check (max_photos_per_member is null or max_photos_per_member > 0),
  opens_at timestamptz,
  closes_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_photocomp_rounds_status
  on public.photocomp_rounds (status, created_at desc);

alter table public.photocomp_rounds enable row level security;

drop policy if exists "HKN members can view non-draft photocomp rounds" on public.photocomp_rounds;
create policy "HKN members can view non-draft photocomp rounds"
  on public.photocomp_rounds for select
  to authenticated
  using (
    private.can_manage_photocomp()
    or (status <> 'draft' and private.is_hkn_member())
  );

drop policy if exists "Photocomp managers can manage rounds" on public.photocomp_rounds;
create policy "Photocomp managers can manage rounds"
  on public.photocomp_rounds for all
  to authenticated
  using (private.can_manage_photocomp())
  with check (private.can_manage_photocomp());

create table if not exists public.photocomp_submissions (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.photocomp_rounds (id) on delete cascade,
  submitted_by uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null default 'image/jpeg',
  file_size_bytes integer not null default 0 check (file_size_bytes >= 0),
  caption text not null default '',
  category text not null default 'General',
  moderation_status text not null default 'approved'
    check (moderation_status in ('pending', 'approved', 'hidden')),
  is_winner boolean not null default false,
  winner_label text not null default '',
  moderated_by uuid references public.profiles (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_photocomp_submissions_round
  on public.photocomp_submissions (round_id, created_at desc);

create index if not exists idx_photocomp_submissions_submitter
  on public.photocomp_submissions (submitted_by, created_at desc);

alter table public.photocomp_submissions enable row level security;

drop policy if exists "HKN members can view approved or own photocomp submissions" on public.photocomp_submissions;
create policy "HKN members can view approved or own photocomp submissions"
  on public.photocomp_submissions for select
  to authenticated
  using (
    private.can_manage_photocomp()
    or submitted_by = private.current_profile_id()
    or (
      private.is_hkn_member()
      and moderation_status = 'approved'
    )
  );

drop policy if exists "HKN members can insert own photocomp submissions" on public.photocomp_submissions;
create policy "HKN members can insert own photocomp submissions"
  on public.photocomp_submissions for insert
  to authenticated
  with check (
    private.is_hkn_member()
    and submitted_by = private.current_profile_id()
    and exists (
      select 1
      from public.photocomp_rounds r
      where r.id = photocomp_submissions.round_id
        and r.status = 'open'
    )
  );

drop policy if exists "Members can delete own photocomp submissions" on public.photocomp_submissions;
create policy "Members can delete own photocomp submissions"
  on public.photocomp_submissions for delete
  to authenticated
  using (
    submitted_by = private.current_profile_id()
    or private.can_manage_photocomp()
  );

drop policy if exists "Photocomp managers can update photocomp submissions" on public.photocomp_submissions;
create policy "Photocomp managers can update photocomp submissions"
  on public.photocomp_submissions for update
  to authenticated
  using (private.can_manage_photocomp())
  with check (private.can_manage_photocomp());

-- Storage RLS for photocomp bucket (folder structure: <round_id>/<profile_id>/<filename>)
drop policy if exists "HKN members can upload photocomp files" on storage.objects;
create policy "HKN members can upload photocomp files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'photocomp'
    and private.is_hkn_member()
    and (storage.foldername(name))[2] = private.current_profile_id()::text
  );

drop policy if exists "HKN members can read photocomp files" on storage.objects;
create policy "HKN members can read photocomp files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'photocomp'
    and (
      private.is_hkn_member()
      or private.can_manage_photocomp()
    )
  );

drop policy if exists "Members and managers can delete photocomp files" on storage.objects;
create policy "Members and managers can delete photocomp files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'photocomp'
    and (
      (storage.foldername(name))[2] = private.current_profile_id()::text
      or private.can_manage_photocomp()
    )
  );

-- Seed a default open Photocomp round if none exist
insert into public.photocomp_rounds (semester_id, title, description, status)
select
  (select id from public.semesters where is_active = true order by created_at desc limit 1),
  'Chapter Photocomp',
  'Submit your favorite photos from IEEE-HKN Beta Epsilon events, tutoring, dB Cafe shifts, and socials. Unlimited uploads — no 10-file Google Form cap!',
  'open'
where not exists (select 1 from public.photocomp_rounds);
