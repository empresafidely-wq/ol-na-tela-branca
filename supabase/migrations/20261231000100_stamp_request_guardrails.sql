-- Keep check-in limits correct across local midnight, release stale requests,
-- and prevent a customer from immediately retrying after a rejection.

create or replace function public._assert_stamp_limit(p_cycle_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_store public.stores%rowtype;
  v_last timestamptz;
  v_today_count integer;
  v_start timestamptz;
  v_card uuid;
begin
  select s.* into v_store
  from public.stores s
  join public.card_cycles cc on cc.store_id = s.id
  where cc.id = p_cycle_id;
  select card_id into v_card from public.card_cycles where id = p_cycle_id;

  v_start := pg_catalog.date_trunc('day', pg_catalog.now() at time zone v_store.timezone)
             at time zone v_store.timezone;

  -- The daily cap uses the store's local day, while the interval always uses
  -- the customer's most recent valid stamp, including a stamp from yesterday.
  select max(e.created_at),
         count(*) filter (where e.created_at >= v_start)::integer
    into v_last, v_today_count
  from public.stamp_events e
  where e.cycle_id in (select cc.id from public.card_cycles cc where cc.card_id = v_card)
    and e.event_type = 'stamp'
    and not exists (
      select 1 from public.stamp_events r where r.reverses_event_id = e.id
    );

  if v_today_count >= v_store.max_stamps_per_day then
    raise exception using errcode = 'P0001', message = 'Este cliente já recebeu o máximo de carimbos de hoje.';
  end if;
  if v_last is not null and v_last > pg_catalog.now() - pg_catalog.make_interval(mins => v_store.stamp_interval_minutes) then
    raise exception using errcode = 'P0001', message = 'Ainda não chegou o horário do próximo carimbo.';
  end if;
end;
$$;

-- This is a separate server call so stale requests are committed as expired
-- even when the following check-in request is rejected by the interval rule.
create or replace function public.customer_expire_stamp_requests(p_session_hash bytea)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_store uuid;
  v_card uuid;
  v_expired integer;
begin
  if auth.role() <> 'service_role' then
    raise exception using errcode = '42501', message = 'Acesso pelo servidor.';
  end if;

  select customer_id, store_id into v_customer, v_store
  from public.customer_sessions
  where token_hash = p_session_hash and revoked_at is null and expires_at > pg_catalog.now();
  if not found then
    raise exception using errcode = '28000', message = 'A sessão expirou. Recupere o cartão com a loja.';
  end if;

  select id into v_card
  from public.cards
  where customer_id = v_customer and store_id = v_store and status = 'active';
  if v_card is null then return 0; end if;

  update public.stamp_requests
  set status = 'expired', answered_at = pg_catalog.now()
  where card_id = v_card and status = 'pending' and expires_at <= pg_catalog.now();
  get diagnostics v_expired = row_count;
  return v_expired;
end;
$$;
revoke all on function public.customer_expire_stamp_requests(bytea) from public, anon, authenticated;
grant execute on function public.customer_expire_stamp_requests(bytea) to service_role;

create or replace function public.customer_request_stamp(p_session_hash bytea, p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_store uuid;
  v_card uuid;
  v_cycle uuid;
  v_request uuid;
  v_last_rejection timestamptz;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  select customer_id, store_id into v_customer, v_store from public.customer_sessions
  where token_hash = p_session_hash and revoked_at is null and expires_at > pg_catalog.now();
  if not found then raise exception using errcode = '28000', message = 'A sessão expirou. Recupere o cartão com a loja.'; end if;
  select id into v_card from public.cards where customer_id = v_customer and store_id = v_store and status = 'active';
  select id into v_cycle from public.card_cycles where card_id = v_card and store_id = v_store and completed_at is null for update;
  if v_cycle is null then raise exception using errcode = 'P0001', message = 'O cartão completou os carimbos ou precisa de atendimento da loja.'; end if;

  select r.answered_at into v_last_rejection
  from public.stamp_requests r
  where r.card_id = v_card and r.status = 'rejected'
  order by r.answered_at desc nulls last
  limit 1;
  if v_last_rejection > pg_catalog.now() - interval '2 minutes' then
    raise exception using errcode = 'P0001', message = 'A loja recusou o pedido. Aguarde 2 minutos antes de solicitar novamente.';
  end if;

  perform public._assert_stamp_limit(v_cycle);
  insert into public.stamp_requests(id, store_id, card_id)
  values (coalesce(p_request_id, gen_random_uuid()), v_store, v_card)
  on conflict do nothing returning id into v_request;
  if v_request is null then
    select id into v_request from public.stamp_requests where card_id = v_card and status = 'pending' and expires_at > pg_catalog.now();
  end if;
  if v_request is null then raise exception using errcode = 'P0001', message = 'Já existe um pedido pendente para este cartão.'; end if;
  return v_request;
end;
$$;

create or replace function public.respond_stamp_request(p_request_id uuid, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.stamp_requests%rowtype;
  v_result jsonb;
begin
  select * into v_request from public.stamp_requests where id = p_request_id for update;
  if not found or not public.is_store_member(v_request.store_id) then
    raise exception using errcode = '42501', message = 'Pedido não encontrado ou sem acesso.';
  end if;
  if v_request.status <> 'pending' then
    raise exception using errcode = 'P0001', message = 'Este pedido já foi respondido ou expirou.';
  end if;
  if v_request.expires_at <= pg_catalog.now() then
    update public.stamp_requests
    set status = 'expired', answered_by = (select auth.uid()), answered_at = pg_catalog.now()
    where id = p_request_id;
    insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id)
    values (v_request.store_id, (select auth.uid()), 'stamp_request.expired', 'stamp_request', p_request_id);
    return jsonb_build_object('approved', false, 'expired', true);
  end if;
  if p_approve then
    v_result := public.staff_stamp(v_request.store_id, v_request.card_id, 'request', v_request.id);
    update public.stamp_requests set status = 'approved', answered_by = (select auth.uid()), answered_at = pg_catalog.now() where id = p_request_id;
  else
    update public.stamp_requests set status = 'rejected', answered_by = (select auth.uid()), answered_at = pg_catalog.now() where id = p_request_id;
    v_result := jsonb_build_object('approved', false);
  end if;
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id)
  values (v_request.store_id, (select auth.uid()), case when p_approve then 'stamp_request.approved' else 'stamp_request.rejected' end,
    'stamp_request', p_request_id);
  return v_result || jsonb_build_object('approved', p_approve);
end;
$$;

revoke all on function public.customer_request_stamp(bytea, uuid) from public, anon, authenticated;
grant execute on function public.customer_request_stamp(bytea, uuid) to service_role;
revoke all on function public.respond_stamp_request(uuid, boolean) from public, anon;
grant execute on function public.respond_stamp_request(uuid, boolean) to authenticated;
