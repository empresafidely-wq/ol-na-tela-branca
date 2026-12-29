-- Etapa 3: recuperação, links, privacidade, mensagens e operação da loja.
-- A migration só acrescenta colunas e funções; não apaga registros.

alter table public.recovery_requests
  add column if not exists verification_code text;

create or replace function public.customer_card_snapshot(p_session_hash bytea)
returns jsonb
language plpgsql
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

create or replace function public.customer_request_recovery(
  p_store_slug text,
  p_phone_e164 text,
  p_verification_code text,
  p_pending_session_token_hash bytea
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid;
  v_customer uuid;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  if p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' or p_verification_code !~ '^[0-9]{2}$'
    or p_pending_session_token_hash is null or octet_length(p_pending_session_token_hash) <> 32 then
    raise exception using errcode = '22023', message = 'Pedido de recuperação inválido.';
  end if;
  select id into v_store from public.stores where slug = lower(btrim(p_store_slug));
  if v_store is null then return; end if;
  select id into v_customer from public.customers where store_id = v_store and phone_e164 = p_phone_e164;
  if v_customer is null then return; end if;
  update public.recovery_requests set status = 'cancelled'
  where store_id = v_store and customer_id = v_customer and status = 'pending';
  insert into public.recovery_requests(store_id, customer_id, verification_code, pending_session_token_hash)
  values (v_store, v_customer, p_verification_code, p_pending_session_token_hash);
end;
$$;

create or replace function public.staff_decide_recovery(
  p_request_id uuid,
  p_approve boolean,
  p_verification_code text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.recovery_requests%rowtype;
begin
  select * into v_request from public.recovery_requests where id = p_request_id for update;
  if not found or not public.is_store_member(v_request.store_id) then
    raise exception using errcode = '42501', message = 'Pedido não encontrado ou sem acesso.';
  end if;
  if v_request.status <> 'pending' or v_request.expires_at <= pg_catalog.now() then
    update public.recovery_requests set status = 'expired', decided_at = pg_catalog.now()
    where id = p_request_id and status = 'pending';
    raise exception using errcode = 'P0001', message = 'Este pedido venceu. Peça ao cliente para tentar novamente.';
  end if;
  if not p_approve then
    update public.recovery_requests set status = 'rejected', decided_by = (select auth.uid()), decided_at = pg_catalog.now()
    where id = p_request_id;
    return false;
  end if;
  if p_verification_code is distinct from v_request.verification_code then
    update public.recovery_requests
    set attempts = attempts + 1,
        status = case when attempts + 1 >= 3 then 'cancelled' else 'pending' end,
        decided_by = case when attempts + 1 >= 3 then (select auth.uid()) else null end,
        decided_at = case when attempts + 1 >= 3 then pg_catalog.now() else null end
    where id = p_request_id;
    return false;
  end if;
  update public.customer_sessions set revoked_at = pg_catalog.now()
  where store_id = v_request.store_id and customer_id = v_request.customer_id and revoked_at is null;
  update public.personal_links set revoked_at = pg_catalog.now()
  where store_id = v_request.store_id and customer_id = v_request.customer_id and revoked_at is null;
  insert into public.customer_sessions(store_id, customer_id, token_hash, expires_at)
  values (v_request.store_id, v_request.customer_id, v_request.pending_session_token_hash, pg_catalog.now() + interval '400 days');
  update public.recovery_requests set status = 'approved', decided_by = (select auth.uid()), decided_at = pg_catalog.now()
  where id = p_request_id;
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id)
  values (v_request.store_id, (select auth.uid()), 'customer.recovery.approved', 'recovery_request', p_request_id);
  return true;
end;
$$;

create or replace function public.staff_create_personal_link(p_customer_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer public.customers%rowtype;
  v_token text;
begin
  select * into v_customer from public.customers where id = p_customer_id;
  if not found or not public.is_store_owner(v_customer.store_id) then
    raise exception using errcode = '42501', message = 'Somente o dono pode criar um link novo.';
  end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  update public.personal_links set revoked_at = pg_catalog.now()
  where store_id = v_customer.store_id and customer_id = v_customer.id and revoked_at is null;
  insert into public.personal_links(store_id, customer_id, token_hash, expires_at)
  values (v_customer.store_id, v_customer.id, extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), pg_catalog.now() + interval '7 days');
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id)
  values (v_customer.store_id, (select auth.uid()), 'customer.personal_link.created', 'customer', v_customer.id);
  return v_token;
end;
$$;

create or replace function public.customer_redeem_personal_link(p_token_hash bytea, p_session_token_hash bytea)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_link public.personal_links%rowtype;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  if octet_length(p_token_hash) <> 32 or octet_length(p_session_token_hash) <> 32 then
    raise exception using errcode = '22023', message = 'Link inválido.';
  end if;
  select * into v_link from public.personal_links
  where token_hash = p_token_hash and revoked_at is null and expires_at > pg_catalog.now() for update;
  if not found then return null; end if;
  update public.customer_sessions set revoked_at = pg_catalog.now()
  where store_id = v_link.store_id and customer_id = v_link.customer_id and revoked_at is null;
  update public.personal_links set revoked_at = pg_catalog.now()
  where store_id = v_link.store_id and customer_id = v_link.customer_id and revoked_at is null;
  insert into public.customer_sessions(store_id, customer_id, token_hash, expires_at)
  values (v_link.store_id, v_link.customer_id, p_session_token_hash, pg_catalog.now() + interval '400 days');
  return public.customer_card_snapshot(p_session_token_hash);
end;
$$;

create or replace function public.customer_create_personal_link(p_session_hash bytea)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_store uuid;
  v_phone text;
  v_token text;
begin
  if auth.role() <> 'service_role' then raise exception using errcode = '42501', message = 'Acesso pelo servidor.'; end if;
  select customer_id, store_id into v_customer, v_store from public.customer_sessions
  where token_hash = p_session_hash and revoked_at is null and expires_at > pg_catalog.now();
  if not found then return null; end if;
  select phone_e164 into v_phone from public.customers where id = v_customer and store_id = v_store;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  update public.personal_links set revoked_at = pg_catalog.now()
  where store_id = v_store and customer_id = v_customer and revoked_at is null;
  insert into public.personal_links(store_id, customer_id, token_hash, expires_at)
  values (v_store, v_customer, extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), pg_catalog.now() + interval '7 days');
  return jsonb_build_object('token', v_token, 'phone_e164', v_phone);
end;
$$;

create or replace function public.owner_change_customer_phone(p_customer_id uuid, p_phone_e164 text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer public.customers%rowtype;
begin
  select * into v_customer from public.customers where id = p_customer_id for update;
  if not found or not public.is_store_owner(v_customer.store_id) then
    raise exception using errcode = '42501', message = 'Somente o dono pode trocar este telefone.';
  end if;
  if p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception using errcode = '22023', message = 'Digite o telefone com DDI e DDD.';
  end if;
  if exists (select 1 from public.customers where store_id = v_customer.store_id and phone_e164 = p_phone_e164 and id <> p_customer_id) then
    raise exception using errcode = '23505', message = 'Este telefone já tem cartão nesta loja.';
  end if;
  update public.customers set phone_e164 = p_phone_e164, updated_at = pg_catalog.now() where id = p_customer_id;
  update public.customer_sessions set revoked_at = pg_catalog.now()
  where customer_id = p_customer_id and store_id = v_customer.store_id and revoked_at is null;
  update public.personal_links set revoked_at = pg_catalog.now()
  where customer_id = p_customer_id and store_id = v_customer.store_id and revoked_at is null;
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id, details)
  values (v_customer.store_id, (select auth.uid()), 'customer.phone.changed', 'customer', p_customer_id,
    jsonb_build_object('old_phone', v_customer.phone_e164, 'new_phone', p_phone_e164));
end;
$$;

create or replace function public.staff_record_message_open(p_customer_id uuid, p_template_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_customer public.customers%rowtype;
  v_promotions_accepted boolean;
begin
  select * into v_customer from public.customers where id = p_customer_id;
  if not found or not public.is_store_member(v_customer.store_id) then
    raise exception using errcode = '42501', message = 'Cliente não encontrado ou sem acesso.';
  end if;
  if p_template_key not in ('miss-you', 'one-left', 'reward-ready', 'promotion') then
    raise exception using errcode = '22023', message = 'Modelo de mensagem inválido.';
  end if;
  select c.accepted into v_promotions_accepted from public.consents c
  where c.store_id = v_customer.store_id and c.customer_id = p_customer_id and c.consent_type = 'promotions'
  order by c.decided_at desc limit 1;
  if p_template_key = 'promotion' and not coalesce(v_promotions_accepted, false) then
    raise exception using errcode = '42501', message = 'Este cliente não aceitou receber promoções.';
  end if;
  insert into public.message_logs(store_id, customer_id, template_key, actor_user_id)
  values (v_customer.store_id, p_customer_id, p_template_key, (select auth.uid()));
end;
$$;

create or replace function public.link_accepted_staff_invites()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null and (old.email_confirmed_at is null or old.email is distinct from new.email) then
    update public.store_members set user_id = new.id, status = 'active', updated_at = pg_catalog.now()
    where lower(invited_email) = lower(new.email) and status = 'invited'
      and role = 'staff' and (user_id is null or user_id = new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists link_accepted_staff_invites_trigger on auth.users;
create trigger link_accepted_staff_invites_trigger
after update of email_confirmed_at, email on auth.users
for each row execute function public.link_accepted_staff_invites();

create or replace function public.touch_store_member_last_seen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at then
    update public.store_members set last_seen_at = new.last_sign_in_at, updated_at = pg_catalog.now()
    where user_id = new.id and status = 'active';
  end if;
  return new;
end;
$$;

drop trigger if exists touch_store_member_last_seen_trigger on auth.users;
create trigger touch_store_member_last_seen_trigger
after update of last_sign_in_at on auth.users
for each row execute function public.touch_store_member_last_seen();

create or replace function public.owner_anonymize_customer(p_customer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer public.customers%rowtype;
  v_anonymous_phone text;
begin
  select * into v_customer from public.customers where id = p_customer_id for update;
  if not found or not public.is_store_owner(v_customer.store_id) then
    raise exception using errcode = '42501', message = 'Somente o dono pode excluir os dados deste cliente.';
  end if;
  loop
    v_anonymous_phone := '+9' || pg_catalog.lpad((pg_catalog.floor(pg_catalog.random() * 10000000000000)::bigint)::text, 13, '0');
    exit when not exists (
      select 1 from public.customers where store_id = v_customer.store_id and phone_e164 = v_anonymous_phone and id <> p_customer_id
    );
  end loop;
  update public.customers set full_name = 'Cliente removido', phone_e164 = v_anonymous_phone,
    last_access_at = null, updated_at = pg_catalog.now() where id = p_customer_id;
  update public.customer_sessions set revoked_at = pg_catalog.now()
  where customer_id = p_customer_id and store_id = v_customer.store_id and revoked_at is null;
  update public.personal_links set revoked_at = pg_catalog.now()
  where customer_id = p_customer_id and store_id = v_customer.store_id and revoked_at is null;
  insert into public.audit_logs(store_id, actor_user_id, action, target_type, target_id)
  values (v_customer.store_id, (select auth.uid()), 'customer.anonymized', 'customer', p_customer_id);
end;
$$;

revoke all on function public.customer_request_recovery(text, text, text, bytea) from public, anon, authenticated;
grant execute on function public.customer_request_recovery(text, text, text, bytea) to service_role;
revoke all on function public.staff_decide_recovery(uuid, boolean, text) from public, anon;
grant execute on function public.staff_decide_recovery(uuid, boolean, text) to authenticated;
revoke all on function public.staff_create_personal_link(uuid) from public, anon;
grant execute on function public.staff_create_personal_link(uuid) to authenticated;
revoke all on function public.customer_redeem_personal_link(bytea, bytea) from public, anon, authenticated;
grant execute on function public.customer_redeem_personal_link(bytea, bytea) to service_role;
revoke all on function public.customer_create_personal_link(bytea) from public, anon, authenticated;
grant execute on function public.customer_create_personal_link(bytea) to service_role;
revoke all on function public.owner_change_customer_phone(uuid, text) from public, anon;
grant execute on function public.owner_change_customer_phone(uuid, text) to authenticated;
revoke all on function public.staff_record_message_open(uuid, text) from public, anon;
grant execute on function public.staff_record_message_open(uuid, text) to authenticated;
revoke all on function public.owner_anonymize_customer(uuid) from public, anon;
grant execute on function public.owner_anonymize_customer(uuid) to authenticated;
revoke all on function public.link_accepted_staff_invites() from public, anon, authenticated;
revoke all on function public.touch_store_member_last_seen() from public, anon, authenticated;

comment on column public.recovery_requests.verification_code is 'Short-lived two-digit in-person confirmation; visible only to store staff through RLS.';
