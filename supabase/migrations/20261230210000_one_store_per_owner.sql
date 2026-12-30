-- Enforce one store per owner account. The transaction lock prevents two simultaneous
-- signup requests from creating separate stores for the same account.
create or replace function public.create_store(
  p_name text,
  p_slug text,
  p_business_type text,
  p_reward_name text,
  p_stamps_required integer,
  p_brand_color text default '#14255c',
  p_utm_source text default null,
  p_utm_medium text default null,
  p_utm_campaign text default null,
  p_utm_content text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_store_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'Entre com seu e-mail para criar a loja.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text, 803));

  if exists (select 1 from public.stores where owner_id = v_user_id) then
    raise exception using errcode = '23505', message = 'owner already has a store';
  end if;
  if p_stamps_required not in (5, 8, 10) then
    raise exception using errcode = '22023', message = 'Escolha 5, 8 ou 10 carimbos.';
  end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception using errcode = '22023', message = 'O endereço da loja não é válido.';
  end if;

  insert into public.stores (
    owner_id, name, slug, business_type, brand_color,
    utm_source, utm_medium, utm_campaign, utm_content
  ) values (
    v_user_id, p_name, p_slug, coalesce(nullif(btrim(p_business_type), ''), 'outro'),
    coalesce(p_brand_color, '#14255c'), p_utm_source, p_utm_medium, p_utm_campaign, p_utm_content
  ) returning id into v_store_id;

  insert into public.store_members(store_id, user_id, role, status)
  values (v_store_id, v_user_id, 'owner', 'active');

  insert into public.programs(store_id, reward_name, stamps_required, version, active, created_by)
  values (v_store_id, p_reward_name, p_stamps_required, 1, true, v_user_id);

  insert into public.subscriptions(store_id, plan_key, status, trial_ends_at)
  values (v_store_id, 'trial', 'trial', pg_catalog.now() + interval '7 days');

  return v_store_id;
end;
$$;

revoke all on function public.create_store(text, text, text, text, integer, text, text, text, text, text) from public, anon;
grant execute on function public.create_store(text, text, text, text, integer, text, text, text, text, text) to authenticated;
