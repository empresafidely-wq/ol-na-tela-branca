-- Platform administration and merchant billing. Additive only: existing
-- stores, subscriptions, customers and payment history are preserved.

create table if not exists public.platform_admins (
  email text primary key check (email = lower(btrim(email))),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.platform_admins(email)
values ('empresafidely@gmail.com')
on conflict (email) do update set active = true;

create table if not exists public.platform_settings (
  id boolean primary key default true check (id),
  trial_days integer not null default 7 check (trial_days between 1 and 90),
  monthly_price numeric(8, 2) not null default 19.90 check (monthly_price > 0),
  updated_at timestamptz not null default now()
);

insert into public.platform_settings(id, trial_days, monthly_price)
values (true, 7, 19.90)
on conflict (id) do nothing;

alter table public.subscriptions
  add column if not exists payment_provider text,
  add column if not exists mercadopago_preapproval_id text,
  add column if not exists mercadopago_external_reference text,
  add column if not exists payment_method text;

create unique index if not exists subscriptions_mercadopago_preapproval_uidx
  on public.subscriptions(mercadopago_preapproval_id)
  where mercadopago_preapproval_id is not null;

create table if not exists public.platform_payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  provider text not null check (provider in ('mercadopago')),
  provider_payment_id text not null unique,
  external_reference text not null,
  amount numeric(8, 2) not null check (amount > 0),
  currency text not null default 'BRL' check (currency = 'BRL'),
  payment_method text not null check (payment_method in ('pix', 'card')),
  pix_qr_code text,
  pix_qr_code_base64 text,
  expires_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'refunded', 'charged_back')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists platform_payments_paid_idx
  on public.platform_payments(status, paid_at desc);
create index if not exists platform_payments_store_idx
  on public.platform_payments(store_id, created_at desc);

alter table public.platform_admins enable row level security;
alter table public.platform_settings enable row level security;
alter table public.platform_payments enable row level security;

create policy subscriptions_member_read on public.subscriptions for select to authenticated
using (public.is_store_member(store_id));

-- These tables are accessed only by trusted server functions using the
-- Supabase secret key. No browser role receives table access or an RLS policy.
revoke all on public.platform_admins from public, anon, authenticated;
revoke all on public.platform_settings from public, anon, authenticated;
revoke all on public.platform_payments from public, anon, authenticated;

create or replace function public.apply_platform_trial_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_trial_days integer;
begin
  if new.plan_key = 'trial' then
    select trial_days into v_trial_days from public.platform_settings where id = true;
    new.trial_ends_at := pg_catalog.now() + pg_catalog.make_interval(days => coalesce(v_trial_days, 7));
  end if;
  return new;
end;
$$;

drop trigger if exists subscriptions_apply_platform_trial_defaults on public.subscriptions;
create trigger subscriptions_apply_platform_trial_defaults
before insert on public.subscriptions
for each row execute function public.apply_platform_trial_defaults();

revoke all on function public.apply_platform_trial_defaults() from public, anon, authenticated;

-- Entitlement gate: expired or cancelled shops cannot create cards, check-ins
-- or redemptions, even if a caller invokes an RPC outside the visible UI.
create or replace function public.is_store_entitled(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.subscriptions s
    where s.store_id = p_store_id
      and (
        (s.status = 'trial' and s.trial_ends_at > pg_catalog.now())
        or (s.status = 'active' and (s.current_period_ends_at is null or s.current_period_ends_at > pg_catalog.now()))
      )
  );
$$;
revoke all on function public.is_store_entitled(uuid) from public, anon, authenticated;

create or replace function public.enforce_store_entitlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid;
  v_event_type text;
  v_status text;
begin
  v_store_id := (pg_catalog.to_jsonb(new) ->> 'store_id')::uuid;
  v_event_type := pg_catalog.to_jsonb(new) ->> 'event_type';
  v_status := pg_catalog.to_jsonb(new) ->> 'status';

  if tg_table_name = 'stamp_events' and v_event_type <> 'stamp' then
    return new;
  end if;
  if tg_table_name = 'stamp_requests' and tg_op = 'UPDATE' and v_status <> 'approved' then
    return new;
  end if;
  if public.is_store_entitled(v_store_id) then
    return new;
  end if;
  raise exception using errcode = 'P0001', message = 'O plano da loja venceu. Reative em Planos para continuar.';
end;
$$;
revoke all on function public.enforce_store_entitlement() from public, anon, authenticated;

drop trigger if exists customers_require_active_plan on public.customers;
create trigger customers_require_active_plan before insert on public.customers
for each row execute function public.enforce_store_entitlement();

drop trigger if exists cycles_require_active_plan on public.card_cycles;
create trigger cycles_require_active_plan before insert on public.card_cycles
for each row execute function public.enforce_store_entitlement();

drop trigger if exists stamps_require_active_plan on public.stamp_events;
create trigger stamps_require_active_plan before insert on public.stamp_events
for each row execute function public.enforce_store_entitlement();

drop trigger if exists stamp_requests_require_active_plan on public.stamp_requests;
create trigger stamp_requests_require_active_plan before insert or update on public.stamp_requests
for each row execute function public.enforce_store_entitlement();

drop trigger if exists redemptions_require_active_plan on public.redemptions;
create trigger redemptions_require_active_plan before insert on public.redemptions
for each row execute function public.enforce_store_entitlement();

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
    and public.is_store_entitled(s.id)
  limit 1;
$$;

