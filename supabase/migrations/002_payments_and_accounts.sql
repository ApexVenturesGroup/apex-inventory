-- Apex Ventures — SQL file 2 of 2
-- Paste this whole file into the Supabase SQL Editor and click Run, after file 1.
-- Safe to run more than once.
--
-- What it does:
--   * Adds a payments table so "Mark paid" can keep a payment record.
--   * Adds a reorder point on products (defaults to 5). The inventory screen uses it.
--   * Adds a chart of accounts and journal tables for a later bookkeeping phase.
--     This version of the app does not post journal entries yet.

alter table public.products add column if not exists reorder_point numeric(12,2) default 5;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('in', 'out')),
  customer_id uuid references public.customers(id),
  supplier_id uuid references public.suppliers(id),
  invoice_id uuid references public.sales_invoices(id),
  po_id uuid references public.purchase_orders(id),
  amount numeric(12,2) not null check (amount >= 0),
  payment_date date not null default current_date,
  method text,
  reference text,
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  account_type text not null check (account_type in ('asset', 'liability', 'equity', 'income', 'expense')),
  is_active boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null default current_date,
  memo text,
  reference_type text,
  reference_id uuid,
  created_at timestamptz default now()
);

create table if not exists public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.journal_entries(id) on delete cascade,
  account_id uuid not null references public.accounts(id),
  debit numeric(12,2) not null default 0,
  credit numeric(12,2) not null default 0,
  memo text,
  check (debit >= 0 and credit >= 0)
);

insert into public.accounts (code, name, account_type)
values
  ('1000', 'Cash', 'asset'),
  ('1100', 'Accounts Receivable', 'asset'),
  ('1200', 'Inventory', 'asset'),
  ('2000', 'Accounts Payable', 'liability'),
  ('3000', 'Owner Equity', 'equity'),
  ('4000', 'Sales', 'income'),
  ('5000', 'Cost of Goods Sold', 'expense')
on conflict (code) do nothing;

create index if not exists payments_invoice_id_idx on public.payments (invoice_id);
create index if not exists payments_po_id_idx on public.payments (po_id);
create index if not exists journal_lines_entry_id_idx on public.journal_lines (entry_id);

grant usage on schema public to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'payments',
    'accounts',
    'journal_entries',
    'journal_lines'
  ]
  loop
    execute format('revoke all on table public.%I from public', t);
    execute format('revoke all on table public.%I from anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant select, insert, update, delete on table public.%I to service_role', t);
    end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists authenticated_full_access on public.%I', t);
    execute format(
      'create policy authenticated_full_access on public.%I for all to authenticated using (true) with check (true)',
      t
    );
  end loop;
end $$;
