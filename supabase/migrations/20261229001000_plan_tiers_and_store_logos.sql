-- Three per-store customer tiers and owner-managed public store logos.
-- Existing subscription and customer rows are preserved.

alter table public.subscriptions
  drop constraint if exists subscriptions_plan_key_check;
alter table public.subscriptions
  add constraint subscriptions_plan_key_check
  check (plan_key in ('trial', 'base', 'pro', 'business'));

alter table public.platform_payments
  add column if not exists plan_key text not null default 'base';
alter table public.platform_payments
  drop constraint if exists platform_payments_plan_key_check;
alter table public.platform_payments
  add constraint platform_payments_plan_key_check
  check (plan_key in ('base', 'pro', 'business'));

create or replace function public.enforce_customer_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan_key text;
  v_plan_status text;
  v_limit integer;
  v_current integer;
begin
  -- Serialize registrations for the same store to prevent concurrent requests
  -- from slipping past the per-store cap.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.store_id::text, 0)
  );

  select s.plan_key, s.status into v_plan_key, v_plan_status
  from public.subscriptions as s
  where s.store_id = new.store_id;

  v_limit := case when v_plan_status = 'active' then
    case v_plan_key
      when 'pro' then 250
      when 'business' then 500
      else 100
    end
  else 100 end;

  select count(*)::integer into v_current
  from public.customers as c
  where c.store_id = new.store_id;

  if v_current >= v_limit then
    raise exception using
      errcode = 'P0001',
      message = pg_catalog.format(
        'A loja atingiu o limite de %s clientes do plano. Escolha um plano maior para cadastrar mais clientes.',
        v_limit
      );
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_customer_plan_limit() from public, anon, authenticated;
drop trigger if exists customers_enforce_plan_customer_limit on public.customers;
create trigger customers_enforce_plan_customer_limit
  before insert on public.customers
  for each row execute function public.enforce_customer_plan_limit();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('store-logos', 'store-logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists store_logos_public_read on storage.objects;
create policy store_logos_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'store-logos');

drop policy if exists store_logos_owner_insert on storage.objects;
create policy store_logos_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'store-logos'
    and exists (
      select 1 from public.store_members as member
      where member.store_id::text = (storage.foldername(name))[1]
        and member.user_id = (select auth.uid())
        and member.role = 'owner'
        and member.status = 'active'
    )
  );

drop policy if exists store_logos_owner_update on storage.objects;
create policy store_logos_owner_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'store-logos'
    and exists (
      select 1 from public.store_members as member
      where member.store_id::text = (storage.foldername(name))[1]
        and member.user_id = (select auth.uid())
        and member.role = 'owner'
        and member.status = 'active'
    )
  )
  with check (
    bucket_id = 'store-logos'
    and exists (
      select 1 from public.store_members as member
      where member.store_id::text = (storage.foldername(name))[1]
        and member.user_id = (select auth.uid())
        and member.role = 'owner'
        and member.status = 'active'
    )
  );

drop policy if exists store_logos_owner_delete on storage.objects;
create policy store_logos_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'store-logos'
    and exists (
      select 1 from public.store_members as member
      where member.store_id::text = (storage.foldername(name))[1]
        and member.user_id = (select auth.uid())
        and member.role = 'owner'
        and member.status = 'active'
    )
  );
