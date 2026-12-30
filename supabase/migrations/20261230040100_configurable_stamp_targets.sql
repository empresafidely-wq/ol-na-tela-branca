-- Let a store owner choose a practical card goal and apply it to open cycles.
-- Existing stamp balances and event history are preserved.

alter table public.programs
  drop constraint if exists programs_stamps_required_check;
alter table public.programs
  add constraint programs_stamps_required_check check (stamps_required between 5 and 30);

alter table public.card_cycles
  drop constraint if exists card_cycles_stamps_required_check;
alter table public.card_cycles
  add constraint card_cycles_stamps_required_check check (stamps_required between 5 and 30);
alter table public.card_cycles
  drop constraint if exists card_cycles_stamp_balance_check;
alter table public.card_cycles
  add constraint card_cycles_stamp_balance_check check (stamp_balance >= 0);

create or replace function public.update_store_card(
  p_store_id uuid,
  p_reward_name text,
  p_stamps_required integer,
  p_brand_color text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
  v_program_id uuid;
begin
  if not public.is_store_owner(p_store_id) then
    raise exception using errcode = '42501', message = 'Somente o dono pode personalizar o cartão.';
  end if;
  if length(btrim(p_reward_name)) not between 2 and 120
    or p_stamps_required not between 5 and 30 then
    raise exception using errcode = '22023', message = 'Confira o prêmio e escolha de 5 a 30 carimbos.';
  end if;
  if p_brand_color !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception using errcode = '22023', message = 'A cor escolhida não é válida.';
  end if;

  select version into v_version
  from public.programs
  where store_id = p_store_id and active
  for update;
  if v_version is null then
    raise exception using errcode = 'P0002', message = 'O programa desta loja não foi encontrado.';
  end if;

  update public.stores set brand_color = p_brand_color where id = p_store_id;
  update public.programs set active = false where store_id = p_store_id and active;
  insert into public.programs(store_id, reward_name, stamps_required, version, active, created_by)
  values (p_store_id, btrim(p_reward_name), p_stamps_required, v_version + 1, true, (select auth.uid()))
  returning id into v_program_id;

  update public.card_cycles
  set program_id = v_program_id,
      reward_snapshot = btrim(p_reward_name),
      stamps_required = p_stamps_required,
      completed_at = case
        when stamp_balance >= p_stamps_required then coalesce(completed_at, pg_catalog.now())
        else null
      end
  where store_id = p_store_id and completed_at is null;
end;
$$;

revoke all on function public.update_store_card(uuid, text, integer, text) from public, anon;
grant execute on function public.update_store_card(uuid, text, integer, text) to authenticated;
