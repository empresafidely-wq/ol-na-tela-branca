create or replace function public.platform_admin_store_customer_counts(p_store_ids uuid[])
returns table(store_id uuid, customer_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select c.store_id, count(*)::bigint
  from public.customers as c
  where c.store_id = any(coalesce(p_store_ids, '{}'::uuid[]))
  group by c.store_id;
$$;

revoke all on function public.platform_admin_store_customer_counts(uuid[]) from public, anon, authenticated;
grant execute on function public.platform_admin_store_customer_counts(uuid[]) to service_role;
