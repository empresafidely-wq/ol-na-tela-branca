-- Etapa 2: cadastro de cliente, carimbo, pedido e entrega do prêmio.
-- Todas as operações com saldo são atômicas e adicionam eventos ao livro-razão.

alter table public.card_cycles
  add column if not exists redeemed_at timestamptz;

create unique index if not exists card_cycles_one_unredeemed_reward_uidx
  on public.card_cycles(card_id)
  where completed_at is not null and redeemed_at is null;

create table if not exists public.request_limits (
  scope text not null check (scope in ('customer-ip', 'customer-phone', 'recovery-ip', 'recovery-phone')),
  key_hash bytea not null check (octet_length(key_hash) = 32),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now(),
  primary key (scope, key_hash)
);
alter table public.request_limits enable row level security;

create or replace function public.public_store_card(p_slug text)
returns table (
  store_id uuid,
  store_name text,
  store_slug text,
  brand_color text,
  logo_url text,
  timezone text,
  reward_name text,
  stamps_required integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.name, s.slug, s.brand_color, s.logo_url, s.timezone,
         p.reward_name, p.stamps_required
  from public.stores s
  join public.programs p on p.store_id = s.id and p.active
  where s.slug = lower(btrim(p_slug))
  limit 1;
$$;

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

  select max(e.created_at), count(*)::integer
    into v_last, v_today_count
  from public.stamp_events e
  where e.cycle_id in (select cc.id from public.card_cycles cc where cc.card_id = v_card)
    and e.event_type = 'stamp'
    and e.created_at >= v_start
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

create or replace function public.staff_create_customer(
  p_store_id uuid,
  p_full_name text,
  p_phone_e164 text,
  p_privacy_version text,
  p_promotions_opt_in boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid;
  v_card_id uuid;
  v_program public.programs%rowtype;
begin
  if auth.role() <> 'service_role' and not public.is_store_member(p_store_id) then
    raise exception using errcode = '42501', message = 'Você não tem acesso a esta loja.';
  end if;
  if length(btrim(p_full_name)) not between 2 and 120
     or p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$'
     or length(btrim(p_privacy_version)) not between 1 and 40 then
    raise exception using errcode = '22023', message = 'Confira nome, WhatsApp e aceite de privacidade.';
  end if;
  if exists (select 1 from public.customers c where c.store_id = p_store_id and c.phone_e164 = p_phone_e164) then
    raise exception using errcode = '23505', message = 'Este WhatsApp já tem cartão nesta loja. Use “Já tenho cartão”.';
  end if;
  select * into v_program from public.programs where store_id = p_store_id and active for share;
  if not found then
    raise exception using errcode = 'P0002', message = 'O cartão desta loja não está disponível.';
  end if;
  insert into public.customers(store_id, full_name, phone_e164)
  values (p_store_id, btrim(p_full_name), p_phone_e164)
  returning id into v_customer_id;
  insert into public.cards(store_id, customer_id) values (p_store_id, v_customer_id) returning id into v_card_id;
  insert into public.card_cycles(store_id, card_id, program_id, reward_snapshot, stamps_required)
  values (p_store_id, v_card_id, v_program.id, v_program.reward_name, v_program.stamps_required);
  insert into public.consents(store_id, customer_id, consent_type, policy_version, accepted)
  values (p_store_id, v_customer_id, 'privacy', btrim(p_privacy_version), true),
         (p_store_id, v_customer_id, 'promotions', btrim(p_privacy_version), coalesce(p_promotions_opt_in, false));
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id)
  values (p_store_id, (select auth.uid()), 'customer.created', 'customer', v_customer_id);
  return v_customer_id;
end;
$$;

create or replace function public.staff_stamp(
  p_store_id uuid,
  p_card_id uuid,
  p_source text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cycle public.card_cycles%rowtype;
  v_event_id uuid;
  v_actor uuid := (select auth.uid());
begin
  if not public.is_store_member(p_store_id) then
    raise exception using errcode = '42501', message = 'Você não tem acesso a esta loja.';
  end if;
  if p_source not in ('camera', 'search', 'request') then
    raise exception using errcode = '22023', message = 'Origem do carimbo inválida.';
  end if;
  select e.id into v_event_id from public.stamp_events e
  where e.store_id = p_store_id and e.idempotency_key = p_idempotency_key;
  if v_event_id is not null then
    select cc.* into v_cycle from public.card_cycles cc
    join public.stamp_events e on e.cycle_id = cc.id where e.id = v_event_id;
    return jsonb_build_object('event_id', v_event_id, 'cycle_id', v_cycle.id, 'balance', v_cycle.stamp_balance, 'duplicate', true);
  end if;
  select cc.* into v_cycle
  from public.card_cycles cc join public.cards c on c.id = cc.card_id
  where cc.store_id = p_store_id and cc.card_id = p_card_id and c.status = 'active'
    and cc.completed_at is null
  for update of cc;
  if not found then
    raise exception using errcode = 'P0002', message = 'Não há um ciclo ativo para este cartão. Confira se o prêmio anterior foi entregue.';
  end if;
  perform public._assert_stamp_limit(v_cycle.id);
  insert into public.stamp_events(store_id, cycle_id, event_type, quantity, source, actor_user_id, idempotency_key)
  values (p_store_id, v_cycle.id, 'stamp', 1, p_source, v_actor, p_idempotency_key)
  returning id into v_event_id;
  update public.card_cycles
  set stamp_balance = stamp_balance + 1,
      completed_at = case when stamp_balance + 1 >= stamps_required then pg_catalog.now() else null end
  where id = v_cycle.id returning * into v_cycle;
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id)
  values (p_store_id, v_actor, 'stamp.created', 'stamp_event', v_event_id);
  return jsonb_build_object('event_id', v_event_id, 'cycle_id', v_cycle.id, 'balance', v_cycle.stamp_balance,
    'stamps_required', v_cycle.stamps_required, 'reward_ready', v_cycle.completed_at is not null, 'duplicate', false);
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
    update public.stamp_requests set status = 'expired', answered_by = (select auth.uid()), answered_at = pg_catalog.now() where id = p_request_id;
    raise exception using errcode = 'P0001', message = 'O pedido venceu. Peça ao cliente para solicitar novamente.';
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

create or replace function public.reverse_stamp(p_event_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.stamp_events%rowtype;
  v_cycle public.card_cycles%rowtype;
  v_actor uuid := (select auth.uid());
  v_new_event uuid;
begin
  select * into v_event from public.stamp_events where id = p_event_id and event_type = 'stamp';
  if not found or not public.is_store_member(v_event.store_id) then
    raise exception using errcode = '42501', message = 'Carimbo não encontrado ou sem acesso.';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 4 then
    raise exception using errcode = '22023', message = 'Informe o motivo do estorno.';
  end if;
  if exists (select 1 from public.stamp_events where reverses_event_id = p_event_id) then
    raise exception using errcode = '23505', message = 'Este carimbo já foi estornado.';
  end if;
  if not public.is_store_owner(v_event.store_id)
    and (v_event.actor_user_id is distinct from v_actor or v_event.created_at < pg_catalog.now() - interval '10 minutes') then
    raise exception using errcode = '42501', message = 'Atendentes podem desfazer apenas o próprio carimbo nos primeiros 10 minutos.';
  end if;
  select * into v_cycle from public.card_cycles where id = v_event.cycle_id for update;
  if v_cycle.redeemed_at is not null then
    raise exception using errcode = 'P0001', message = 'O prêmio já foi entregue; esse carimbo não pode ser estornado.';
  end if;
  insert into public.stamp_events(store_id, cycle_id, event_type, quantity, source, actor_user_id,
    idempotency_key, reverses_event_id, reason)
  values (v_event.store_id, v_event.cycle_id, 'reversal', v_event.quantity, 'reversal', v_actor,
    gen_random_uuid(), v_event.id, btrim(p_reason)) returning id into v_new_event;
  update public.card_cycles set stamp_balance = greatest(0, stamp_balance - v_event.quantity),
    completed_at = case when stamp_balance - v_event.quantity < stamps_required then null else completed_at end
  where id = v_cycle.id;
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id, details)
  values (v_event.store_id, v_actor, case when public.is_store_owner(v_event.store_id) then 'stamp.reversed' else 'stamp.undone' end,
    'stamp_event', v_event.id, jsonb_build_object('reason', btrim(p_reason), 'reversal_event_id', v_new_event));
  return v_new_event;
end;
$$;

create or replace function public.deliver_reward(p_cycle_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cycle public.card_cycles%rowtype;
  v_program public.programs%rowtype;
  v_redemption uuid;
begin
  select * into v_cycle from public.card_cycles where id = p_cycle_id for update;
  if not found or not public.is_store_member(v_cycle.store_id) then
    raise exception using errcode = '42501', message = 'Ciclo não encontrado ou sem acesso.';
  end if;
  if v_cycle.completed_at is null or v_cycle.stamp_balance < v_cycle.stamps_required then
    raise exception using errcode = 'P0001', message = 'Este cartão ainda não completou os carimbos.';
  end if;
  if v_cycle.redeemed_at is not null then
    raise exception using errcode = '23505', message = 'Este prêmio já foi entregue.';
  end if;
  insert into public.redemptions(store_id, cycle_id, reward_snapshot, handed_by)
  values (v_cycle.store_id, v_cycle.id, v_cycle.reward_snapshot, (select auth.uid())) returning id into v_redemption;
  update public.card_cycles set redeemed_at = pg_catalog.now() where id = v_cycle.id;
  select * into v_program from public.programs where store_id = v_cycle.store_id and active;
  insert into public.card_cycles(store_id, card_id, program_id, reward_snapshot, stamps_required)
  values (v_cycle.store_id, v_cycle.card_id, v_program.id, v_program.reward_name, v_program.stamps_required);
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id)
  values (v_cycle.store_id, (select auth.uid()), 'reward.delivered', 'redemption', v_redemption);
  return v_redemption;
end;
$$;

-- RPCs para funções de servidor com a chave service_role. O navegador nunca recebe essa chave.
create or replace function public.customer_register(
  p_store_slug text,
  p_full_name text,
  p_phone_e164 text,
  p_privacy_version text,
  p_promotions_opt_in boolean,
  p_session_hash bytea
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.stores%rowtype;
  v_customer uuid;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  select * into v_store from public.stores where slug = lower(btrim(p_store_slug));
  if not found then return jsonb_build_object('status', 'unavailable'); end if;
  if exists (select 1 from public.customers where store_id = v_store.id and phone_e164 = p_phone_e164) then
    return jsonb_build_object('status', 'existing');
  end if;
  if p_session_hash is null or octet_length(p_session_hash) <> 32 then raise exception using errcode = '22023', message = 'Sessão inválida.'; end if;
  v_customer := public.staff_create_customer(v_store.id, p_full_name, p_phone_e164, p_privacy_version, p_promotions_opt_in);
  insert into public.customer_sessions(store_id, customer_id, token_hash, expires_at)
  values (v_store.id, v_customer, p_session_hash, pg_catalog.now() + interval '400 days');
  return public.customer_card_snapshot(p_session_hash);
end;
$$;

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
  update public.customers set last_access_at = pg_catalog.now() where id = v_customer;
  select jsonb_build_object('store', jsonb_build_object('name', s.name, 'slug', s.slug, 'brand_color', s.brand_color, 'logo_url', s.logo_url),
    'customer_name', c.full_name, 'card_id', ca.id, 'qr_code', ca.qr_code, 'cycle_id', cc.id,
    'reward_name', cc.reward_snapshot, 'stamps_required', cc.stamps_required, 'stamp_balance', cc.stamp_balance,
    'reward_ready', cc.completed_at is not null, 'redeemed', cc.redeemed_at is not null)
  into v_result
  from public.customers c join public.stores s on s.id = c.store_id
  join public.cards ca on ca.customer_id = c.id and ca.store_id = s.id and ca.status = 'active'
  join public.card_cycles cc on cc.card_id = ca.id and cc.store_id = s.id and cc.redeemed_at is null
  where c.id = v_customer and s.id = v_store
  order by cc.started_at desc limit 1;
  return v_result;
end;
$$;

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
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  select customer_id, store_id into v_customer, v_store from public.customer_sessions
  where token_hash = p_session_hash and revoked_at is null and expires_at > pg_catalog.now();
  if not found then raise exception using errcode = '28000', message = 'A sessão expirou. Recupere o cartão com a loja.'; end if;
  select id into v_card from public.cards where customer_id = v_customer and store_id = v_store and status = 'active';
  select id into v_cycle from public.card_cycles where card_id = v_card and store_id = v_store and completed_at is null for update;
  if v_cycle is null then raise exception using errcode = 'P0001', message = 'O cartão completou os carimbos ou precisa de atendimento da loja.'; end if;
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

create or replace function public.customer_set_promotions(p_session_hash bytea, p_accepted boolean, p_policy_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_customer uuid; v_store uuid;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  select customer_id, store_id into v_customer, v_store from public.customer_sessions
  where token_hash = p_session_hash and revoked_at is null and expires_at > pg_catalog.now();
  if not found then raise exception using errcode = '28000', message = 'A sessão expirou.'; end if;
  insert into public.consents(store_id, customer_id, consent_type, policy_version, accepted)
  values (v_store, v_customer, 'promotions', p_policy_version, p_accepted);
end;
$$;

create or replace function public.consume_request_limit(
  p_scope text,
  p_key_hash bytea,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_started timestamptz;
  v_count integer;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  if p_scope not in ('customer-ip', 'customer-phone', 'recovery-ip', 'recovery-phone')
    or octet_length(p_key_hash) <> 32 or p_max_requests < 1 or p_window_seconds < 1 then
    raise exception using errcode = '22023', message = 'Limite inválido.';
  end if;
  insert into public.request_limits(scope, key_hash, window_started_at, request_count)
  values (p_scope, p_key_hash, v_now, 1)
  on conflict (scope, key_hash) do update set
    window_started_at = case
      when public.request_limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= v_now then v_now
      else public.request_limits.window_started_at end,
    request_count = case
      when public.request_limits.window_started_at + pg_catalog.make_interval(secs => p_window_seconds) <= v_now then 1
      else public.request_limits.request_count + 1 end,
    updated_at = v_now
  returning window_started_at, request_count into v_started, v_count;
  return v_count <= p_max_requests;
end;
$$;

-- Auditoria de decisões de dono/equipe; tabelas de eventos continuam sem INSERT direto.
create policy customers_staff_insert on public.customers for insert to authenticated
with check (public.is_store_member(store_id));
create policy stamp_requests_staff_update on public.stamp_requests for update to authenticated
using (public.is_store_member(store_id)) with check (public.is_store_member(store_id));

revoke all on function public.public_store_card(text) from public;
grant execute on function public.public_store_card(text) to anon, authenticated;
revoke all on function public._assert_stamp_limit(uuid) from public, anon, authenticated;
revoke all on function public.staff_create_customer(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.staff_create_customer(uuid, text, text, text, boolean) to authenticated;
revoke all on function public.staff_stamp(uuid, uuid, text, uuid) from public, anon;
grant execute on function public.staff_stamp(uuid, uuid, text, uuid) to authenticated;
revoke all on function public.respond_stamp_request(uuid, boolean) from public, anon;
grant execute on function public.respond_stamp_request(uuid, boolean) to authenticated;
revoke all on function public.reverse_stamp(uuid, text) from public, anon;
grant execute on function public.reverse_stamp(uuid, text) to authenticated;
revoke all on function public.deliver_reward(uuid) from public, anon;
grant execute on function public.deliver_reward(uuid) to authenticated;
revoke all on function public.customer_register(text, text, text, text, boolean, bytea) from public, anon, authenticated;
grant execute on function public.customer_register(text, text, text, text, boolean, bytea) to service_role;
revoke all on function public.customer_card_snapshot(bytea) from public, anon, authenticated;
grant execute on function public.customer_card_snapshot(bytea) to service_role;
revoke all on function public.customer_request_stamp(bytea, uuid) from public, anon, authenticated;
grant execute on function public.customer_request_stamp(bytea, uuid) to service_role;
revoke all on function public.customer_set_promotions(bytea, boolean, text) from public, anon, authenticated;
grant execute on function public.customer_set_promotions(bytea, boolean, text) to service_role;
revoke all on function public.consume_request_limit(text, bytea, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_request_limit(text, bytea, integer, integer) to service_role;

comment on function public.customer_register(text, text, text, text, boolean, bytea) is 'Server-only: caller creates the raw token, passes SHA-256 only, then sets an HttpOnly cookie.';
comment on function public.customer_card_snapshot(bytea) is 'Server-only: reads the customer card after validating the stored token hash.';
comment on function public.customer_request_stamp(bytea, uuid) is 'Server-only: creates one pending request after checking the customer session and store limits.';
