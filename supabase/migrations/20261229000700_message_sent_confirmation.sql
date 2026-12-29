-- Store a merchant-confirmed send separately from opening WhatsApp.
alter table public.message_logs
  add column if not exists sent_at timestamptz;

create or replace function public.staff_record_message_open(p_customer_id uuid, p_template_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer public.customers%rowtype;
  v_promotions_accepted boolean;
begin
  select * into v_customer from public.customers where id = p_customer_id;
  if not found or not public.is_store_member(v_customer.store_id) then
    raise exception using errcode = '42501', message = 'Cliente não encontrado ou sem acesso.';
  end if;
  if p_template_key is null or length(p_template_key) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'Modelo de mensagem inválido.';
  end if;
  if p_template_key = 'promotion' or left(p_template_key, 10) = 'promotion:' then
    select c.accepted into v_promotions_accepted from public.consents c
    where c.store_id = v_customer.store_id
      and c.customer_id = p_customer_id
      and c.consent_type = 'promotions'
    order by c.decided_at desc limit 1;
    if not coalesce(v_promotions_accepted, false) then
      raise exception using errcode = '42501', message = 'Este cliente não aceitou receber promoções.';
    end if;
  end if;
  insert into public.message_logs(store_id, customer_id, template_key, actor_user_id)
  values (v_customer.store_id, p_customer_id, p_template_key, (select auth.uid()));
end;
$$;

create or replace function public.staff_confirm_message_sent(p_customer_id uuid, p_template_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid;
  v_message_id uuid;
begin
  select store_id into v_store_id
  from public.customers
  where id = p_customer_id;
  if v_store_id is null or not public.is_store_member(v_store_id) then
    raise exception using errcode = '42501', message = 'Cliente não encontrado ou sem acesso.';
  end if;
  select id into v_message_id
  from public.message_logs
  where store_id = v_store_id
    and customer_id = p_customer_id
    and template_key = p_template_key
    and actor_user_id = (select auth.uid())
    and sent_at is null
    and whatsapp_opened_at > pg_catalog.now() - interval '24 hours'
  order by whatsapp_opened_at desc
  limit 1
  for update;
  if v_message_id is null then
    raise exception using errcode = 'P0002', message = 'Não encontrei uma mensagem aberta para confirmar.';
  end if;
  update public.message_logs
  set sent_at = pg_catalog.now()
  where id = v_message_id;
end;
$$;

revoke all on function public.staff_record_message_open(uuid, text) from public, anon;
grant execute on function public.staff_record_message_open(uuid, text) to authenticated;
revoke all on function public.staff_confirm_message_sent(uuid, text) from public, anon;
grant execute on function public.staff_confirm_message_sent(uuid, text) to authenticated;

notify pgrst, 'reload schema';

