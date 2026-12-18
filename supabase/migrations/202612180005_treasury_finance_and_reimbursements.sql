-- IEEE-HKN Beta Epsilon: Treasury, Finance Tracker & Member Reimbursements
-- Additive & idempotent migration.

-- 1. Event financial tracking columns (expected vs. confirmed actuals)
alter table public.events
  add column if not exists expected_revenue_cents integer not null default 0 check (expected_revenue_cents >= 0),
  add column if not exists expected_cost_cents integer not null default 0 check (expected_cost_cents >= 0),
  add column if not exists actual_revenue_cents integer check (actual_revenue_cents is null or actual_revenue_cents >= 0),
  add column if not exists actual_cost_cents integer check (actual_cost_cents is null or actual_cost_cents >= 0),
  add column if not exists finance_confirmed_at timestamptz,
  add column if not exists finance_confirmed_by uuid references public.profiles(id) on delete set null;

-- 2. Semester Category Budgets
create table if not exists public.finance_budgets (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid not null references public.semesters(id) on delete cascade,
  category text not null check (char_length(btrim(category)) between 1 and 80),
  allocated_cents integer not null default 0 check (allocated_cents >= 0),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (semester_id, category)
);

create index if not exists idx_finance_budgets_semester
  on public.finance_budgets (semester_id);

-- 3. Member & Officer Reimbursement Requests
create table if not exists public.reimbursement_requests (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid references public.semesters(id) on delete set null,
  event_id uuid references public.events(id) on delete set null,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  category text not null check (char_length(btrim(category)) between 1 and 80),
  amount_cents integer not null check (amount_cents > 0),
  expected_amount_cents integer check (expected_amount_cents is null or expected_amount_cents >= 0),
  vendor text check (vendor is null or char_length(vendor) <= 120),
  purchase_date date not null default current_date,
  payment_method text not null check (payment_method in ('venmo', 'zelle', 'check', 'umich_shortcode', 'other')),
  payment_handle text check (payment_handle is null or char_length(payment_handle) <= 200),
  notes text check (notes is null or char_length(notes) <= 1500),
  receipt_path text check (receipt_path is null or char_length(receipt_path) <= 500),
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'paid', 'rejected')),
  reviewer_id uuid references public.profiles(id) on delete set null,
  reviewer_notes text check (reviewer_notes is null or char_length(reviewer_notes) <= 1000),
  reviewed_at timestamptz,
  paid_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reimbursement_requests_status_created
  on public.reimbursement_requests (status, created_at desc);

create index if not exists idx_reimbursement_requests_requester
  on public.reimbursement_requests (requester_id, created_at desc);

create index if not exists idx_reimbursement_requests_unemailed
  on public.reimbursement_requests (created_at asc)
  where emailed_at is null and status = 'submitted';

-- 4. Semester Finance Ledger Transactions
create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  semester_id uuid references public.semesters(id) on delete set null,
  event_id uuid references public.events(id) on delete set null,
  reimbursement_id uuid references public.reimbursement_requests(id) on delete set null,
  tx_type text not null check (tx_type in ('revenue', 'expense')),
  status text not null default 'confirmed' check (status in ('projected', 'confirmed', 'void')),
  category text not null check (char_length(btrim(category)) between 1 and 80),
  description text not null check (char_length(btrim(description)) between 1 and 300),
  amount_cents integer not null check (amount_cents >= 0),
  occurred_on date not null default current_date,
  source text not null default 'manual' check (source in ('manual', 'event', 'reimbursement', 'db_cafe')),
  created_by uuid references public.profiles(id) on delete set null,
  confirmed_by uuid references public.profiles(id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_finance_transactions_semester_date
  on public.finance_transactions (semester_id, occurred_on desc);

create index if not exists idx_finance_transactions_event
  on public.finance_transactions (event_id)
  where event_id is not null;

create unique index if not exists idx_finance_transactions_reimbursement_uniq
  on public.finance_transactions (reimbursement_id)
  where reimbursement_id is not null and status <> 'void';

-- 5. Row-Level Security
alter table public.finance_budgets enable row level security;
alter table public.reimbursement_requests enable row level security;
alter table public.finance_transactions enable row level security;

-- finance_budgets policies
drop policy if exists "finance_budgets_officer_select" on public.finance_budgets;
create policy "finance_budgets_officer_select"
  on public.finance_budgets
  for select
  to authenticated
  using ((select private.is_officer_or_admin()));

drop policy if exists "finance_budgets_officer_insert" on public.finance_budgets;
create policy "finance_budgets_officer_insert"
  on public.finance_budgets
  for insert
  to authenticated
  with check ((select private.is_officer_or_admin()));

drop policy if exists "finance_budgets_officer_update" on public.finance_budgets;
create policy "finance_budgets_officer_update"
  on public.finance_budgets
  for update
  to authenticated
  using ((select private.is_officer_or_admin()))
  with check ((select private.is_officer_or_admin()));

drop policy if exists "finance_budgets_admin_delete" on public.finance_budgets;
create policy "finance_budgets_admin_delete"
  on public.finance_budgets
  for delete
  to authenticated
  using ((select private.is_admin()));

-- finance_transactions policies
drop policy if exists "finance_transactions_officer_select" on public.finance_transactions;
create policy "finance_transactions_officer_select"
  on public.finance_transactions
  for select
  to authenticated
  using ((select private.is_officer_or_admin()));

drop policy if exists "finance_transactions_officer_insert" on public.finance_transactions;
create policy "finance_transactions_officer_insert"
  on public.finance_transactions
  for insert
  to authenticated
  with check ((select private.is_officer_or_admin()));

drop policy if exists "finance_transactions_officer_update" on public.finance_transactions;
create policy "finance_transactions_officer_update"
  on public.finance_transactions
  for update
  to authenticated
  using ((select private.is_officer_or_admin()))
  with check ((select private.is_officer_or_admin()));

drop policy if exists "finance_transactions_admin_delete" on public.finance_transactions;
create policy "finance_transactions_admin_delete"
  on public.finance_transactions
  for delete
  to authenticated
  using ((select private.is_admin()));

-- reimbursement_requests policies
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
    and exists (
      select 1
      from public.profiles p
      where p.id = requester_id
        and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "reimbursements_member_select_own" on public.reimbursement_requests;
create policy "reimbursements_member_select_own"
  on public.reimbursement_requests
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = requester_id
        and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "reimbursements_officer_select_all" on public.reimbursement_requests;
create policy "reimbursements_officer_select_all"
  on public.reimbursement_requests
  for select
  to authenticated
  using ((select private.is_officer_or_admin()));

drop policy if exists "reimbursements_officer_update_all" on public.reimbursement_requests;
create policy "reimbursements_officer_update_all"
  on public.reimbursement_requests
  for update
  to authenticated
  using ((select private.is_officer_or_admin()))
  with check ((select private.is_officer_or_admin()));

drop policy if exists "reimbursements_admin_delete" on public.reimbursement_requests;
create policy "reimbursements_admin_delete"
  on public.reimbursement_requests
  for delete
  to authenticated
  using ((select private.is_admin()));

-- 6. Explicit table grants (including service_role)
revoke all on public.finance_budgets from anon, authenticated;
grant select, insert, update, delete on public.finance_budgets to authenticated;
grant select, insert, update, delete on public.finance_budgets to service_role;

revoke all on public.reimbursement_requests from anon, authenticated;
grant select, insert, update, delete on public.reimbursement_requests to authenticated;
grant select, insert, update, delete on public.reimbursement_requests to service_role;

revoke all on public.finance_transactions from anon, authenticated;
grant select, insert, update, delete on public.finance_transactions to authenticated;
grant select, insert, update, delete on public.finance_transactions to service_role;

-- 7. Private Storage bucket for reimbursement receipts (5MB max, PNG/JPG/WebP/PDF)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reimbursement-receipts',
  'reimbursement-receipts',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];

drop policy if exists "Members can upload own reimbursement receipts" on storage.objects;
create policy "Members can upload own reimbursement receipts"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'reimbursement-receipts'
    and (select private.is_hkn_member())
    and (storage.foldername(name))[1] = 'receipts'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "Members can read own reimbursement receipts" on storage.objects;
create policy "Members can read own reimbursement receipts"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'reimbursement-receipts'
    and (storage.foldername(name))[1] = 'receipts'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "Officers can read all reimbursement receipts" on storage.objects;
create policy "Officers can read all reimbursement receipts"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'reimbursement-receipts'
    and (select private.is_officer_or_admin())
  );
