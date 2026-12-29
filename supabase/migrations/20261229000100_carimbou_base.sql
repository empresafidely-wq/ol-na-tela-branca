-- Carimbou base schema. Additive only: this migration creates new objects and
-- does not drop, truncate, or replace existing tables or data.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (length(btrim(name)) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  business_type text not null default 'barbearia',
  logo_url text,
  brand_color text not null default '#14255c' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  timezone text not null default 'America/Sao_Paulo',
  stamp_interval_minutes integer not null default 240 check (stamp_interval_minutes >= 0),
  max_stamps_per_day integer not null default 1 check (max_stamps_per_day between 1 and 20),
  inactive_days integer not null default 30 check (inactive_days between 1 and 365),
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_members (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  invited_email text,
  role text not null check (role in ('owner', 'staff')),
  status text not null default 'active' check (status in ('invited', 'active', 'removed')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_members_user_or_invite check (user_id is not null or invited_email is not null)
);
create unique index if not exists store_members_store_user_uidx
  on public.store_members(store_id, user_id) where user_id is not null;
create unique index if not exists store_members_store_invite_uidx
  on public.store_members(store_id, lower(invited_email)) where invited_email is not null and status = 'invited';
create unique index if not exists store_members_one_owner_uidx
  on public.store_members(store_id) where role = 'owner' and status = 'active';

create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  reward_name text not null check (length(btrim(reward_name)) between 2 and 120),
  stamps_required integer not null check (stamps_required in (5, 8, 10)),
  version integer not null check (version > 0),
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists programs_one_active_per_store_uidx
  on public.programs(store_id) where active;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 2 and 120),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  last_access_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, phone_e164)
);
create index if not exists customers_store_name_idx on public.customers(store_id, lower(full_name));

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  qr_code text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  status text not null default 'active' check (status in ('active', 'disabled', 'deleted')),
  created_at timestamptz not null default now(),
  unique (store_id, customer_id)
);
create index if not exists cards_store_idx on public.cards(store_id);

create table if not exists public.card_cycles (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  program_id uuid references public.programs(id) on delete set null,
  reward_snapshot text not null,
  stamps_required integer not null check (stamps_required in (5, 8, 10)),
  stamp_balance integer not null default 0 check (stamp_balance between 0 and stamps_required),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((completed_at is null and stamp_balance < stamps_required) or completed_at is not null)
);
create unique index if not exists card_cycles_one_open_per_card_uidx
  on public.card_cycles(card_id) where completed_at is null;
create index if not exists card_cycles_store_idx on public.card_cycles(store_id, started_at desc);

create table if not exists public.stamp_events (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  cycle_id uuid not null references public.card_cycles(id) on delete restrict,
  event_type text not null check (event_type in ('stamp', 'reversal')),
  quantity integer not null default 1 check (quantity > 0),
  source text not null check (source in ('camera', 'search', 'request', 'reversal', 'adjustment')),
  actor_user_id uuid references auth.users(id) on delete set null,
  idempotency_key uuid not null,
  reverses_event_id uuid references public.stamp_events(id) on delete restrict,
  reason text,
  created_at timestamptz not null default now(),
  unique (store_id, idempotency_key),
  check ((event_type = 'reversal' and reverses_event_id is not null) or (event_type = 'stamp' and reverses_event_id is null))
);
create index if not exists stamp_events_cycle_idx on public.stamp_events(cycle_id, created_at desc);
create index if not exists stamp_events_store_idx on public.stamp_events(store_id, created_at desc);

create table if not exists public.stamp_requests (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired')),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  answered_by uuid references auth.users(id) on delete set null,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists stamp_requests_one_pending_per_card_uidx
  on public.stamp_requests(card_id) where status = 'pending';
create index if not exists stamp_requests_store_status_idx on public.stamp_requests(store_id, status, created_at);

create table if not exists public.redemptions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  cycle_id uuid not null unique references public.card_cycles(id) on delete restrict,
  reward_snapshot text not null,
  handed_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.customer_sessions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  token_hash bytea not null unique,
  device_summary text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.personal_links (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.recovery_requests (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete cascade,
  verification_code_hash bytea,
  pending_session_token_hash bytea,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired', 'cancelled')),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  attempts integer not null default 0 check (attempts between 0 and 3),
  decided_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists recovery_requests_store_status_idx on public.recovery_requests(store_id, status, created_at desc);

create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  consent_type text not null check (consent_type in ('privacy', 'promotions')),
  policy_version text not null,
  accepted boolean not null,
  decided_at timestamptz not null default now()
);
create index if not exists consents_customer_idx on public.consents(store_id, customer_id, consent_type, decided_at desc);

create table if not exists public.message_logs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  template_key text not null,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  whatsapp_opened_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists message_logs_store_idx on public.message_logs(store_id, whatsapp_opened_at desc);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null unique references public.stores(id) on delete cascade,
  plan_key text not null default 'trial' check (plan_key in ('trial', 'base', 'pro')),
  status text not null default 'trial' check (status in ('trial', 'active', 'past_due', 'cancelled', 'expired')),
  stripe_customer_id text,
  stripe_subscription_id text,
  trial_ends_at timestamptz,
  current_period_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.billing_events (
  id uuid primary key default gen_random_uuid(),
  stripe_event_id text not null unique,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'received' check (status in ('received', 'processed', 'failed', 'ignored')),
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_store_idx on public.audit_logs(store_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger stores_set_updated_at before update on public.stores
for each row execute function public.set_updated_at();
create trigger store_drafts_set_updated_at before update on public.store_drafts
for each row execute function public.set_updated_at();
create trigger store_members_set_updated_at before update on public.store_members
for each row execute function public.set_updated_at();
create trigger customers_set_updated_at before update on public.customers
for each row execute function public.set_updated_at();

create or replace function public.is_store_member(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.store_members sm
    where sm.store_id = p_store_id
      and sm.user_id = (select auth.uid())
      and sm.status = 'active'
  );
$$;

create or replace function public.is_store_owner(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.store_members sm
    where sm.store_id = p_store_id
      and sm.user_id = (select auth.uid())
      and sm.role = 'owner'
      and sm.status = 'active'
  );
$$;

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
begin
  if not public.is_store_owner(p_store_id) then
    raise exception using errcode = '42501', message = 'Somente o dono pode personalizar o cartão.';
  end if;
  if length(btrim(p_reward_name)) not between 2 and 120 or p_stamps_required not in (5, 8, 10) then
    raise exception using errcode = '22023', message = 'Confira o prêmio e a quantidade de carimbos.';
  end if;
  if p_brand_color !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception using errcode = '22023', message = 'A cor escolhida não é válida.';
  end if;

  select version into v_version from public.programs
  where store_id = p_store_id and active for update;
  if v_version is null then
    raise exception using errcode = 'P0002', message = 'O programa desta loja não foi encontrado.';
  end if;

  update public.stores set brand_color = p_brand_color where id = p_store_id;
  update public.programs set active = false where store_id = p_store_id and active;
  insert into public.programs(store_id, reward_name, stamps_required, version, active, created_by)
  values (p_store_id, btrim(p_reward_name), p_stamps_required, v_version + 1, true, (select auth.uid()));
end;
$$;

alter table public.stores enable row level security;
alter table public.store_drafts enable row level security;
alter table public.store_members enable row level security;
alter table public.programs enable row level security;
alter table public.customers enable row level security;
alter table public.cards enable row level security;
alter table public.card_cycles enable row level security;
alter table public.stamp_events enable row level security;
alter table public.stamp_requests enable row level security;
alter table public.redemptions enable row level security;
alter table public.customer_sessions enable row level security;
alter table public.personal_links enable row level security;
alter table public.recovery_requests enable row level security;
alter table public.consents enable row level security;
alter table public.message_logs enable row level security;
alter table public.subscriptions enable row level security;
alter table public.billing_events enable row level security;
alter table public.audit_logs enable row level security;

create policy stores_select_member on public.stores for select to authenticated
using (public.is_store_member(id));
create policy stores_update_owner on public.stores for update to authenticated
using (public.is_store_owner(id)) with check (public.is_store_owner(id));

create policy drafts_select_owner on public.store_drafts for select to authenticated
using (owner_id = (select auth.uid()));
create policy drafts_insert_owner on public.store_drafts for insert to authenticated
with check (owner_id = (select auth.uid()));
create policy drafts_update_owner on public.store_drafts for update to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy drafts_delete_owner on public.store_drafts for delete to authenticated
using (owner_id = (select auth.uid()));

create policy members_select_self_or_owner on public.store_members for select to authenticated
using (user_id = (select auth.uid()) or public.is_store_owner(store_id));
create policy members_owner_manage on public.store_members for all to authenticated
using (public.is_store_owner(store_id)) with check (public.is_store_owner(store_id));

create policy programs_select_member on public.programs for select to authenticated
using (public.is_store_member(store_id));
create policy programs_owner_manage on public.programs for all to authenticated
using (public.is_store_owner(store_id)) with check (public.is_store_owner(store_id));

-- Customer records and operational ledgers have no direct anon/authenticated
-- table policies. Later customer flows must go through narrow, audited RPCs.
create policy customers_staff_read on public.customers for select to authenticated
using (public.is_store_member(store_id));
create policy customers_owner_update on public.customers for update to authenticated
using (public.is_store_owner(store_id)) with check (public.is_store_owner(store_id));

create policy cards_staff_read on public.cards for select to authenticated
using (public.is_store_member(store_id));
create policy cycles_staff_read on public.card_cycles for select to authenticated
using (public.is_store_member(store_id));
create policy stamp_events_staff_read on public.stamp_events for select to authenticated
using (public.is_store_member(store_id));
create policy stamp_requests_staff_read on public.stamp_requests for select to authenticated
using (public.is_store_member(store_id));
create policy redemptions_staff_read on public.redemptions for select to authenticated
using (public.is_store_member(store_id));
create policy recoveries_staff_read on public.recovery_requests for select to authenticated
using (public.is_store_member(store_id));
create policy consents_staff_read on public.consents for select to authenticated
using (public.is_store_member(store_id));
create policy messages_staff_read on public.message_logs for select to authenticated
using (public.is_store_member(store_id));
create policy subscriptions_owner_read on public.subscriptions for select to authenticated
using (public.is_store_owner(store_id));
create policy audits_owner_read on public.audit_logs for select to authenticated
using (public.is_store_owner(store_id));

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.is_store_member(uuid) from public, anon;
revoke all on function public.is_store_owner(uuid) from public, anon;
grant execute on function public.is_store_member(uuid) to authenticated;
grant execute on function public.is_store_owner(uuid) to authenticated;
revoke all on function public.create_store(text, text, text, text, integer, text, text, text, text, text) from public, anon;
grant execute on function public.create_store(text, text, text, text, integer, text, text, text, text, text) to authenticated;
revoke all on function public.update_store_card(uuid, text, integer, text) from public, anon;
grant execute on function public.update_store_card(uuid, text, integer, text) to authenticated;

comment on table public.customers is 'Direct access is staff-only; customer-facing access must use token-verified RPCs.';
comment on table public.customer_sessions is 'Stores only SHA-256 hashes of customer session tokens.';
comment on table public.personal_links is 'Stores only SHA-256 hashes of one-time personal-link tokens.';
comment on table public.stamp_events is 'Append-only business ledger; corrections are new reversal events.';
