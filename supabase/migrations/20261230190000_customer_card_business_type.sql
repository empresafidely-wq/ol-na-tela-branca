-- Include the store segment in the private customer card snapshot so the
-- customer's stamp icons can follow the card configured by the merchant.
create or replace function public.customer_card_snapshot(p_session_hash bytea)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_store uuid;
  v_result jsonb;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  select cs.customer_id, cs.store_id into v_customer, v_store
  from public.customer_sessions cs where cs.token_hash = p_session_hash and cs.revoked_at is null and cs.expires_at > pg_catalog.now();
  if not found then return null; end if;
  update public.customer_sessions set expires_at = pg_catalog.now() + interval '400 days'
  where token_hash = p_session_hash and revoked_at is null;
  update public.customers set last_access_at = pg_catalog.now() where id = v_customer and store_id = v_store;
  select jsonb_build_object(
    'store', jsonb_build_object(
      'name', s.name,
      'slug', s.slug,
      'brand_color', s.brand_color,
      'logo_url', s.logo_url,
      'business_type', s.business_type
    ),
    'customer_name', c.full_name,
    'card_id', ca.id,
    'qr_code', ca.qr_code,
    'cycle_id', cc.id,
    'reward_name', cc.reward_snapshot,
    'stamps_required', cc.stamps_required,
    'stamp_balance', cc.stamp_balance,
    'reward_ready', cc.completed_at is not null,
    'redeemed', cc.redeemed_at is not null
  )
  into v_result
  from public.customers c join public.stores s on s.id = c.store_id
  join public.cards ca on ca.customer_id = c.id and ca.store_id = s.id and ca.status = 'active'
  join public.card_cycles cc on cc.card_id = ca.id and cc.store_id = s.id and cc.redeemed_at is null
  where c.id = v_customer and s.id = v_store
  order by cc.started_at desc limit 1;
  return v_result;
end;
$$;

revoke all on function public.customer_card_snapshot(bytea) from public, anon, authenticated;
grant execute on function public.customer_card_snapshot(bytea) to service_role;
