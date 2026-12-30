-- Publish only operational rows that are safe for authorized store members.
-- Recovery details and session-token hashes stay out of Realtime payloads.

create table if not exists public.store_request_signals (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  event_kind text not null check (event_kind in ('recovery_changed', 'customer_changed')),
  created_at timestamptz not null default now()
);

create index if not exists store_request_signals_store_created_idx
  on public.store_request_signals(store_id, created_at desc);

alter table public.store_request_signals enable row level security;

drop policy if exists store_request_signals_staff_read on public.store_request_signals;
create policy store_request_signals_staff_read
  on public.store_request_signals for select to authenticated
  using (public.is_store_member(store_id));

revoke all on public.store_request_signals from public, anon, authenticated;
grant select on public.store_request_signals to authenticated;

create or replace function public.emit_recovery_request_signal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.store_request_signals(store_id, event_kind)
  values (new.store_id, case when tg_table_name = 'customers' then 'customer_changed' else 'recovery_changed' end);
  return new;
end;
$$;

revoke all on function public.emit_recovery_request_signal() from public, anon, authenticated;

drop trigger if exists recovery_requests_emit_store_signal on public.recovery_requests;
create trigger recovery_requests_emit_store_signal
  after insert or update on public.recovery_requests
  for each row execute function public.emit_recovery_request_signal();

drop trigger if exists customers_emit_store_signal on public.customers;
create trigger customers_emit_store_signal
  after insert on public.customers
  for each row execute function public.emit_recovery_request_signal();

do $$
declare
  v_table text;
begin
  if not exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    raise exception 'Supabase Realtime publication is not available.';
  end if;

  foreach v_table in array array[
    'stamp_requests',
    'stamp_events',
    'redemptions',
    'store_request_signals'
  ] loop
    if not exists (
      select 1 from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute pg_catalog.format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;
