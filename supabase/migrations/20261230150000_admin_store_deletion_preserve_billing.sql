-- Permit safe merchant removal while retaining the platform's payment ledger.
alter table public.platform_payments
  drop constraint if exists platform_payments_status_check;

alter table public.platform_payments
  add constraint platform_payments_status_check
  check (status in ('pending', 'approved', 'rejected', 'cancelled', 'refunded', 'charged_back'));

alter table public.platform_payments
  alter column store_id drop not null;

alter table public.platform_payments
  drop constraint if exists platform_payments_store_id_fkey;

alter table public.platform_payments
  add constraint platform_payments_store_id_fkey
  foreign key (store_id) references public.stores(id) on delete set null;
