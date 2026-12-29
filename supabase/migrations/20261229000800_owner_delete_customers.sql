create or replace function public.owner_delete_customers(p_customer_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requested integer;
  v_authorized integer;
begin
  if p_customer_ids is null or pg_catalog.cardinality(p_customer_ids) < 1
    or pg_catalog.cardinality(p_customer_ids) > 500 then
    raise exception using errcode = '22023', message = 'Seleção de clientes inválida.';
  end if;

  v_requested := pg_catalog.cardinality(p_customer_ids);
  select pg_catalog.count(*)::integer into v_authorized
  from public.customers c
  where c.id = any(p_customer_ids) and public.is_store_owner(c.store_id);

  if v_authorized <> v_requested then
    raise exception using errcode = '42501', message = 'Um ou mais clientes não existem ou não pertencem a uma loja sua.';
  end if;

  -- Earlier audit entries can contain previous phone numbers in their details.
  delete from public.audit_logs
  where target_type = 'customer' and target_id = any(p_customer_ids);

  insert into public.audit_logs(store_id, actor_user_id, action, target_type, details)
  select distinct c.store_id, (select auth.uid()), 'customer.bulk_deleted', 'customer_batch',
    pg_catalog.jsonb_build_object('count', v_authorized)
  from public.customers c
  where c.id = any(p_customer_ids);

  -- Remove children with restrictive foreign keys before deleting their cycles.
  delete from public.redemptions r
  using public.card_cycles cc, public.cards ca
  where r.cycle_id = cc.id and cc.card_id = ca.id and ca.customer_id = any(p_customer_ids);

  delete from public.stamp_events e
  using public.card_cycles cc, public.cards ca
  where e.cycle_id = cc.id and cc.card_id = ca.id
    and ca.customer_id = any(p_customer_ids) and e.event_type = 'reversal';

  delete from public.stamp_events e
  using public.card_cycles cc, public.cards ca
  where e.cycle_id = cc.id and cc.card_id = ca.id and ca.customer_id = any(p_customer_ids);

  delete from public.customers where id = any(p_customer_ids);
  return v_authorized;
end;
$$;

revoke all on function public.owner_delete_customers(uuid[]) from public, anon;
grant execute on function public.owner_delete_customers(uuid[]) to authenticated;

comment on function public.owner_delete_customers(uuid[]) is
  'Permanently deletes selected customers and their cards, stamp events, redemptions, requests, consents, sessions, links, message logs, and customer-specific audit details. Owner-only.';
