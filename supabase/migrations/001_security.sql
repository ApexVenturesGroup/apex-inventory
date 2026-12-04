-- Apex Ventures — SQL file 1 of 2
-- Paste this whole file into the Supabase SQL Editor and click Run.
-- Safe to run more than once.
--
-- What it does:
--   * Lets signed-in users read and update the inventory and accounting tables.
--   * Turns on row security so the public internet cannot read the data.
--   * Adds indexes so the daily screens stay fast.

grant usage on schema public to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'warehouses',
    'products',
    'inventory_levels',
    'stock_movements',
    'customers',
    'suppliers',
    'purchase_orders',
    'purchase_order_lines',
    'sales_invoices',
    'sales_invoice_lines'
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

create index if not exists inventory_levels_product_id_idx on public.inventory_levels (product_id);
create index if not exists inventory_levels_warehouse_id_idx on public.inventory_levels (warehouse_id);
create index if not exists stock_movements_product_id_idx on public.stock_movements (product_id);
create index if not exists stock_movements_reference_idx on public.stock_movements (reference_type, reference_id);
create index if not exists sales_invoices_status_idx on public.sales_invoices (status);
create index if not exists sales_invoices_customer_id_idx on public.sales_invoices (customer_id);
create index if not exists sales_invoice_lines_invoice_id_idx on public.sales_invoice_lines (invoice_id);
create index if not exists purchase_orders_status_idx on public.purchase_orders (status);
create index if not exists purchase_orders_supplier_id_idx on public.purchase_orders (supplier_id);
create index if not exists purchase_order_lines_po_id_idx on public.purchase_order_lines (po_id);
