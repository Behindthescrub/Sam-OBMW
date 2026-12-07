-- ============================================================================
-- Sam-OBMW · 0001_init.sql
-- Full schema for the 3-role udhaar platform: USER (customer), OWNER (shop),
-- SUPERADMIN (web console). Applied to a fresh Supabase project.
--
-- Design notes
--  * auth.users (managed by Supabase Auth) is the login identity.
--  * public.profiles (1:1 with auth.users, created by trigger) carries role.
--  * RLS is the single source of truth for authorization. Every table is
--    default-deny; policies below open exactly what each role needs.
--  * Recursion rule: policies never sub-select the table they guard; they
--    call SECURITY DEFINER helpers (my_role, my_shop_id, is_my_customer...).
--  * bills/payments inserts go through the create_bill / record_payment RPCs
--    (atomic stock decrement + audit log); direct inserts stay denied.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1) ENUMS
-- ---------------------------------------------------------------------------
do $$ begin
  create type app_role as enum ('USER', 'OWNER', 'SUPERADMIN');
exception when duplicate_object then null; end $$;

do $$ begin
  create type shop_status as enum ('PENDING', 'ACTIVE', 'SUSPENDED');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 2) TABLES
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  role         app_role     not null default 'USER',
  full_name    text         not null default '',
  phone        text         not null default '',
  avatar_url   text,
  is_blocked   boolean      not null default false,
  shop_id      uuid,                          -- fk added after shops exists
  created_at   timestamptz  not null default now(),
  updated_at   timestamptz  not null default now()
);

create table if not exists public.shops (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users(id) on delete cascade,
  name          text not null,
  upi_id        text not null default '',
  phone         text not null default '',
  address       text not null default '',
  status        shop_status not null default 'PENDING',
  max_customers int  not null default 500,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (owner_id)                          -- one shop per owner (v1)
);

alter table public.profiles
  drop constraint if exists profiles_shop_fk;
alter table public.profiles
  add constraint profiles_shop_fk
  foreign key (shop_id) references public.shops(id) on delete set null;

create table if not exists public.customers (
  id             uuid primary key default gen_random_uuid(),
  shop_id        uuid not null references public.shops(id) on delete cascade,
  user_id        uuid references auth.users(id) on delete set null,  -- null = walk-in, no app login
  display_name   text not null,
  phone          text not null default '',
  last_reminded  timestamptz,
  notes          text not null default '',
  is_blocked     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
-- uniqueness: a phone maps to one khata per shop, but only when a phone exists
create unique index if not exists customers_shop_phone_uk
  on public.customers (shop_id, phone) where phone <> '';
create index if not exists customers_shop_idx  on public.customers (shop_id);
create index if not exists customers_user_idx  on public.customers (user_id);
create index if not exists customers_phone_idx on public.customers (phone);

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id) on delete cascade,
  name        text not null,
  price       numeric(10,2) not null check (price >= 0),
  track_stock boolean not null default false,
  stock       int not null default 0 check (stock >= 0),
  low_at      int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists products_shop_idx on public.products (shop_id);

create table if not exists public.bills (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  total       numeric(10,2) not null check (total >= 0),
  items       jsonb not null default '[]',   -- [{name, price, qty, product_id?}]
  is_void     boolean not null default false,
  note        text not null default '',
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists bills_shop_idx    on public.bills (shop_id, created_at desc);
create index if not exists bills_cust_idx    on public.bills (customer_id, created_at desc);
create index if not exists bills_created_idx on public.bills (created_at desc);

create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  amount      numeric(10,2) not null check (amount > 0),
  method      text not null default 'cash',   -- cash | upi | other
  note        text not null default '',
  is_void     boolean not null default false,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists payments_shop_idx on public.payments (shop_id, created_at desc);
create index if not exists payments_cust_idx on public.payments (customer_id, created_at desc);

create table if not exists public.invites (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id) on delete cascade,
  phone       text not null,
  status      text not null default 'PENDING',  -- PENDING | ACCEPTED | REVOKED
  created_at  timestamptz not null default now(),
  unique (shop_id, phone)
);

create table if not exists public.app_config (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

insert into public.app_config (key, value) values
  ('mobile',  '{"min_required_version":"1.0.0","latest_version":"1.0.0","store_url":"https://play.google.com/store/apps/details?id=com.samobmw.app","maintenance_mode":false,"message":""}'),
  ('platform','{"announcement":"","signup_open":true}')
on conflict (key) do nothing;

create table if not exists public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid references auth.users(id) on delete set null,
  actor_role  app_role,
  action      text not null,
  target_type text,
  target_id   text,
  detail      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists audit_created_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- 3) SECURITY DEFINER HELPERS (safe to call from policies; no RLS recursion)
-- ---------------------------------------------------------------------------
create or replace function public.my_role()
returns app_role language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid(); $$;

create or replace function public.my_shop_id()
returns uuid language sql stable security definer set search_path = public
as $$ select shop_id from public.profiles where id = auth.uid(); $$;

create or replace function public.is_superadmin()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select role = 'SUPERADMIN' from public.profiles where id = auth.uid()), false); $$;

-- does the current user own this customer's khata, or is it their own khata?
create or replace function public.can_access_customer(p_customer uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.customers c
    where c.id = p_customer
      and (c.shop_id = public.my_shop_id()      -- owner of the shop
        or c.user_id = auth.uid()               -- the linked USER
        or public.is_superadmin())
  );
$$;

-- is the current user a customer of this shop? (for reading its products)
create or replace function public.is_customer_of_shop(p_shop uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.customers c
    where c.shop_id = p_shop and c.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- 4) TRIGGERS: profile on signup, updated_at, protect privileged columns
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name, phone)
  values (
    new.id, 'USER',
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', new.phone, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists profiles_touch  on public.profiles;
create trigger profiles_touch  before update on public.profiles  for each row execute function public.touch_updated_at();
drop trigger if exists shops_touch     on public.shops;
create trigger shops_touch     before update on public.shops     for each row execute function public.touch_updated_at();
drop trigger if exists customers_touch on public.customers;
create trigger customers_touch before update on public.customers for each row execute function public.touch_updated_at();
drop trigger if exists products_touch  on public.products;
create trigger products_touch  before update on public.products  for each row execute function public.touch_updated_at();

-- owners may edit their shop, but never its status (superadmin-only via RPC)
create or replace function public.guard_shop_status()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  -- privileged path: superadmin via app (is_superadmin), or a direct DBA
  -- session (postgres) doing migrations/seeding. PostgREST sessions connect
  -- as 'authenticator' and thus never match the second condition.
  if old.status is distinct from new.status
     and not public.is_superadmin()
     and session_user not in ('postgres', 'supabase_admin') then
    raise exception 'shop status can only be changed by superadmin';
  end if;
  return new;
end;
$$;

drop trigger if exists shops_status_guard on public.shops;
create trigger shops_status_guard before update on public.shops
  for each row execute function public.guard_shop_status();

-- users may edit their profile, but never their role/shop/blocked
create or replace function public.guard_profile_fields()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  -- privileged path: superadmin via app (is_superadmin), or a direct DBA
  -- session (postgres) doing migrations/seeding. PostgREST sessions connect
  -- as 'authenticator' and thus never match the second condition.
  if not public.is_superadmin()
     and session_user not in ('postgres', 'supabase_admin') then
    if old.role       is distinct from new.role
    or old.shop_id    is distinct from new.shop_id
    or old.is_blocked is distinct from new.is_blocked then
      raise exception 'role/shop/blocked can only be changed by superadmin';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_fields();

-- ---------------------------------------------------------------------------
-- 5) RPCs
-- ---------------------------------------------------------------------------

-- Owner confirms a bill: atomic insert + stock decrement + audit.
create or replace function public.create_bill(
  p_customer_id uuid, p_items jsonb, p_total numeric, p_note text default ''
)
returns public.bills
language plpgsql security definer set search_path = public
as $$
declare
  v_bill public.bills;
  v_shop uuid;
  v_item jsonb;
begin
  select shop_id into v_shop from public.customers where id = p_customer_id;
  if v_shop is null then raise exception 'customer not found'; end if;
  if public.my_shop_id() is distinct from v_shop then
    raise exception 'not your customer';
  end if;
  if not exists (select 1 from public.shops s
                 where s.id = v_shop and s.status = 'ACTIVE') then
    raise exception 'shop not active';
  end if;

  insert into public.bills (shop_id, customer_id, total, items, note, created_by)
  values (v_shop, p_customer_id, p_total, p_items, p_note, auth.uid())
  returning * into v_bill;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if v_item->>'product_id' is not null then
      update public.products
         set stock = greatest(stock - coalesce((v_item->>'qty')::int, 0), 0)
       where id = (v_item->>'product_id')::uuid
         and shop_id = v_shop
         and track_stock;
    end if;
  end loop;

  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, detail)
  values (auth.uid(), 'OWNER', 'bill.create', 'bill', v_bill.id::text,
          jsonb_build_object('total', p_total, 'customer', p_customer_id));
  return v_bill;
end;
$$;

-- Owner records a payment received.
create or replace function public.record_payment(
  p_customer_id uuid, p_amount numeric, p_method text default 'cash', p_note text default ''
)
returns public.payments
language plpgsql security definer set search_path = public
as $$
declare
  v_pay public.payments;
  v_shop uuid;
begin
  select shop_id into v_shop from public.customers where id = p_customer_id;
  if v_shop is null then raise exception 'customer not found'; end if;
  if public.my_shop_id() is distinct from v_shop then
    raise exception 'not your customer';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid amount'; end if;

  insert into public.payments (shop_id, customer_id, amount, method, note, created_by)
  values (v_shop, p_customer_id, p_amount, p_method, p_note, auth.uid())
  returning * into v_pay;

  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, detail)
  values (auth.uid(), 'OWNER', 'payment.record', 'payment', v_pay.id::text,
          jsonb_build_object('amount', p_amount, 'customer', p_customer_id));
  return v_pay;
end;
$$;

-- Khata balance for one customer (bills minus payments, void excluded).
create or replace function public.customer_balance(p_customer uuid)
returns numeric
language sql stable security definer set search_path = public
as $$
  select coalesce((select sum(total)  from public.bills    where customer_id = p_customer and not is_void), 0)
       - coalesce((select sum(amount) from public.payments where customer_id = p_customer and not is_void), 0);
$$;

-- All khatas + balances for the caller's shop (owner).
create or replace function public.my_khatas()
returns table (customer_id uuid, shop_id uuid, display_name text, phone text,
               balance numeric, last_activity timestamptz, is_blocked boolean)
language sql stable security definer set search_path = public
as $$
  with ents as (
    select b.customer_id, b.created_at, b.total as amt, 0::numeric as pay
      from public.bills b
      where not b.is_void and b.shop_id = public.my_shop_id()
    union all
    select p.customer_id, p.created_at, 0::numeric, p.amount
      from public.payments p
      where not p.is_void and p.shop_id = public.my_shop_id()
  )
  select c.id, c.shop_id, c.display_name, c.phone,
         coalesce(sum(e.amt) - sum(e.pay), 0),
         max(e.created_at)::timestamptz,
         c.is_blocked
  from public.customers c
  left join ents e on e.customer_id = c.id
  where c.shop_id = public.my_shop_id()
  group by c.id
$$;

-- USER: list their own khatas across shops.
create or replace function public.my_own_khatas()
returns table (customer_id uuid, shop_id uuid, shop_name text, balance numeric, last_activity timestamptz)
language sql stable security definer set search_path = public
as $$
  select c.id, c.shop_id, s.name,
         public.customer_balance(c.id),
         greatest(
           (select max(created_at) from public.bills    b where b.customer_id = c.id and not b.is_void),
           (select max(created_at) from public.payments p where p.customer_id = c.id and not p.is_void)
         )
  from public.customers c join public.shops s on s.id = c.shop_id
  where c.user_id = auth.uid()
$$;

-- USER: full statement for one of their khatas.
create or replace function public.my_khata_statement(p_customer uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'customer', (select to_jsonb(c) from public.customers c where c.id = p_customer and c.user_id = auth.uid()),
    'shop',     (select jsonb_build_object('name', s.name, 'upi_id', s.upi_id, 'phone', s.phone)
                 from public.shops s join public.customers c on c.shop_id = s.id where c.id = p_customer),
    'balance',  public.customer_balance(p_customer),
    'entries',  (select coalesce(jsonb_agg(x order by at desc), '[]'::jsonb) from (
                   select b.id, 'bill' as kind, b.total as amount, b.items, b.note, b.created_at as at
                   from public.bills b where b.customer_id = p_customer and not b.is_void
                   union all
                   select p.id, 'payment', p.amount, null, p.note, p.created_at
                   from public.payments p where p.customer_id = p_customer and not p.is_void
                 ) x)
  );
$$;

-- USER joins a shop khata by phone (owner must have added them first). Idempotent.
create or replace function public.join_shop_by_phone(p_phone text)
returns public.customers
language plpgsql security definer set search_path = public
as $$
declare v_cust public.customers;
begin
  if public.my_role() is distinct from 'USER' then
    raise exception 'only USER role can join a shop khata';
  end if;
  select * into v_cust from public.customers
   where phone = p_phone and user_id is null and not is_blocked
   order by created_at limit 1;
  if v_cust.id is null then
    raise exception 'no khata found for this number — ask the shopkeeper to add you first';
  end if;
  update public.customers set user_id = auth.uid() where id = v_cust.id
    returning * into v_cust;
  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id)
  values (auth.uid(), 'USER', 'customer.link', 'customer', v_cust.id::text);
  return v_cust;
end;
$$;

-- Superadmin: set shop status (also blocks/unblocks its owner).
create or replace function public.admin_set_shop_status(p_shop uuid, p_status shop_status)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_superadmin() then raise exception 'superadmin only'; end if;
  update public.shops set status = p_status where id = p_shop;
  update public.profiles set is_blocked = (p_status = 'SUSPENDED')
   where shop_id = p_shop and role = 'OWNER';
  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, detail)
  values (auth.uid(), 'SUPERADMIN', 'shop.status', 'shop', p_shop::text, jsonb_build_object('status', p_status));
end;
$$;

-- Superadmin: change a profile's role / blocked flag (never their own).
create or replace function public.admin_set_profile(
  p_user uuid, p_role app_role default null, p_blocked boolean default null
)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_superadmin() then raise exception 'superadmin only'; end if;
  if p_user = auth.uid() then raise exception 'cannot modify your own account here'; end if;
  update public.profiles set
    role       = coalesce(p_role, role),
    is_blocked = coalesce(p_blocked, is_blocked)
  where id = p_user;
  insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, detail)
  values (auth.uid(), 'SUPERADMIN', 'profile.update', 'profile', p_user::text,
          jsonb_build_object('role', p_role, 'blocked', p_blocked));
end;
$$;

-- Superadmin: platform overview KPIs.
create or replace function public.admin_overview()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'total_users',    (select count(*) from public.profiles where role = 'USER'),
    'total_owners',   (select count(*) from public.profiles where role = 'OWNER'),
    'total_shops',    (select count(*) from public.shops),
    'active_shops',   (select count(*) from public.shops where status = 'ACTIVE'),
    'pending_shops',  (select count(*) from public.shops where status = 'PENDING'),
    'suspended_shops',(select count(*) from public.shops where status = 'SUSPENDED'),
    'total_customers',(select count(*) from public.customers),
    'total_bills',    (select count(*) from public.bills where not is_void),
    'total_udhaar',   (select coalesce(sum(total),0) from public.bills where not is_void),
    'total_collected',(select coalesce(sum(amount),0) from public.payments where not is_void),
    'outstanding',    (select coalesce(sum(total),0) from public.bills where not is_void)
                     - (select coalesce(sum(amount),0) from public.payments where not is_void),
    'signups_7d',     (select count(*) from public.profiles where created_at >= now() - interval '7 days'),
    'bills_7d',       (select count(*) from public.bills where not is_void and created_at >= now() - interval '7 days')
  );
$$;

-- Superadmin: one shop drill-down (shop, owner, counts, recent bills).
create or replace function public.admin_shop_detail(p_shop uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'shop',      (select to_jsonb(s) from public.shops s where s.id = p_shop),
    'owner',     (select jsonb_build_object('id', p.id, 'full_name', p.full_name, 'phone', p.phone,
                                            'email', u.email, 'blocked', p.is_blocked, 'created_at', p.created_at)
                  from public.profiles p join auth.users u on u.id = p.id
                  where p.shop_id = p_shop and p.role = 'OWNER' limit 1),
    'customers', (select count(*) from public.customers c where c.shop_id = p_shop),
    'products',  (select count(*) from public.products  pr where pr.shop_id = p_shop),
    'bills',     (select count(*) from public.bills     b where b.shop_id = p_shop),
    'udhaar',    (select coalesce(sum(b.total),0) from public.bills b where b.shop_id = p_shop and not b.is_void),
    'collected', (select coalesce(sum(pay.amount),0) from public.payments pay where pay.shop_id = p_shop and not pay.is_void),
    'recent_bills', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
        select b.id, b.total, b.items, b.created_at, c.display_name
        from public.bills b join public.customers c on c.id = b.customer_id
        where b.shop_id = p_shop
        order by b.created_at desc limit 25) x)
  );
$$;

-- Owner dashboard aggregates.
create or replace function public.my_shop_stats()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'customers',      (select count(*) from public.customers where shop_id = public.my_shop_id()),
    'products',       (select count(*) from public.products where shop_id = public.my_shop_id()),
    'outstanding',    (select coalesce(sum(public.customer_balance(c.id)),0) from public.customers c where c.shop_id = public.my_shop_id()),
    'given_today',    (select coalesce(sum(total),0) from public.bills b where b.shop_id = public.my_shop_id() and not b.is_void and b.created_at >= date_trunc('day', now())),
    'received_today', (select coalesce(sum(amount),0) from public.payments p where p.shop_id = public.my_shop_id() and not p.is_void and p.created_at >= date_trunc('day', now())),
    'low_stock',      (select count(*) from public.products where shop_id = public.my_shop_id() and track_stock and stock <= low_at)
  );
$$;

-- ---------------------------------------------------------------------------
-- 6) ROW LEVEL SECURITY (default deny, then open per role)
-- ---------------------------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.shops      enable row level security;
alter table public.customers  enable row level security;
alter table public.products   enable row level security;
alter table public.bills      enable row level security;
alter table public.payments   enable row level security;
alter table public.invites    enable row level security;
alter table public.app_config enable row level security;
alter table public.audit_logs enable row level security;

-- ---- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.is_superadmin());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update using (id = auth.uid() or public.is_superadmin())
  with check (id = auth.uid() or public.is_superadmin());

-- ---- shops
drop policy if exists shops_select on public.shops;
create policy shops_select on public.shops
  for select using (
    owner_id = auth.uid()
    or public.is_superadmin()
    or (status = 'ACTIVE' and public.is_customer_of_shop(shops.id))
  );

drop policy if exists shops_insert on public.shops;
create policy shops_insert on public.shops
  for insert with check (owner_id = auth.uid());

drop policy if exists shops_update on public.shops;
create policy shops_update on public.shops
  for update using (owner_id = auth.uid() or public.is_superadmin())
  with check (owner_id = auth.uid() or public.is_superadmin());

drop policy if exists shops_delete on public.shops;
create policy shops_delete on public.shops
  for delete using (owner_id = auth.uid() or public.is_superadmin());

-- ---- customers
drop policy if exists customers_select on public.customers;
create policy customers_select on public.customers
  for select using (
    shop_id = public.my_shop_id()
    or user_id = auth.uid()
    or public.is_superadmin()
  );

drop policy if exists customers_insert on public.customers;
create policy customers_insert on public.customers
  for insert with check (shop_id = public.my_shop_id());

drop policy if exists customers_update on public.customers;
create policy customers_update on public.customers
  for update using (shop_id = public.my_shop_id() or public.is_superadmin())
  with check (shop_id = public.my_shop_id() or public.is_superadmin());

drop policy if exists customers_delete on public.customers;
create policy customers_delete on public.customers
  for delete using (shop_id = public.my_shop_id() or public.is_superadmin());

-- ---- products (owner manages; customer of the shop may read active ones)
drop policy if exists products_select on public.products;
create policy products_select on public.products
  for select using (
    shop_id = public.my_shop_id()
    or public.is_superadmin()
    or (is_active and public.is_customer_of_shop(products.shop_id))
  );

drop policy if exists products_insert on public.products;
create policy products_insert on public.products
  for insert with check (shop_id = public.my_shop_id());

drop policy if exists products_update on public.products;
create policy products_update on public.products
  for update using (shop_id = public.my_shop_id() or public.is_superadmin())
  with check (shop_id = public.my_shop_id() or public.is_superadmin());

drop policy if exists products_delete on public.products;
create policy products_delete on public.products
  for delete using (shop_id = public.my_shop_id() or public.is_superadmin());

-- ---- bills (insert only via create_bill RPC; owner may void; users read own)
drop policy if exists bills_select on public.bills;
create policy bills_select on public.bills
  for select using (
    shop_id = public.my_shop_id()
    or public.can_access_customer(bills.customer_id)
  );

drop policy if exists bills_update on public.bills;
create policy bills_update on public.bills
  for update using (shop_id = public.my_shop_id() or public.is_superadmin())
  with check (shop_id = public.my_shop_id() or public.is_superadmin());

drop policy if exists bills_delete on public.bills;
create policy bills_delete on public.bills
  for delete using (public.is_superadmin());

-- ---- payments (insert only via record_payment RPC)
drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments
  for select using (
    shop_id = public.my_shop_id()
    or public.can_access_customer(payments.customer_id)
  );

drop policy if exists payments_update on public.payments;
create policy payments_update on public.payments
  for update using (shop_id = public.my_shop_id() or public.is_superadmin())
  with check (shop_id = public.my_shop_id() or public.is_superadmin());

drop policy if exists payments_delete on public.payments;
create policy payments_delete on public.payments
  for delete using (public.is_superadmin());

-- ---- invites (owner manages; user sees invites for their own phone)
drop policy if exists invites_select on public.invites;
create policy invites_select on public.invites
  for select using (
    shop_id = public.my_shop_id()
    or public.is_superadmin()
    or (status = 'PENDING' and phone = (select phone from public.profiles where id = auth.uid()))
  );

drop policy if exists invites_insert on public.invites;
create policy invites_insert on public.invites
  for insert with check (shop_id = public.my_shop_id());

drop policy if exists invites_update on public.invites;
create policy invites_update on public.invites
  for update using (shop_id = public.my_shop_id());

drop policy if exists invites_delete on public.invites;
create policy invites_delete on public.invites
  for delete using (shop_id = public.my_shop_id());

-- ---- app_config: world-readable (force-update check runs pre-login),
--      superadmin-only writes
drop policy if exists app_config_select on public.app_config;
create policy app_config_select on public.app_config
  for select using (true);

drop policy if exists app_config_write on public.app_config;
create policy app_config_write on public.app_config
  for update using (public.is_superadmin()) with check (public.is_superadmin());

-- ---- audit_logs: written by SECURITY DEFINER RPCs (bypasses RLS),
--      readable by superadmin only
drop policy if exists audit_select on public.audit_logs;
create policy audit_select on public.audit_logs
  for select using (public.is_superadmin());

-- ---------------------------------------------------------------------------
-- 7) permissions for the auto-generated PostgREST roles
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
-- audit_logs: written only by SECURITY DEFINER RPCs (RLS denies direct writes),
-- but the superadmin console must be able to READ it (audit_select policy).
revoke insert, update, delete on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to anon, authenticated;
revoke insert on public.bills, public.payments from authenticated; -- RPC only
grant execute on function public.create_bill(uuid, jsonb, numeric, text) to authenticated;
grant execute on function public.record_payment(uuid, numeric, text, text) to authenticated;
grant execute on function public.customer_balance(uuid) to authenticated;
grant execute on function public.my_khatas() to authenticated;
grant execute on function public.my_own_khatas() to authenticated;
grant execute on function public.my_khata_statement(uuid) to authenticated;
grant execute on function public.join_shop_by_phone(text) to authenticated;
grant execute on function public.my_shop_stats() to authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_shop_detail(uuid) to authenticated;
grant execute on function public.admin_set_shop_status(uuid, shop_status) to authenticated;
grant execute on function public.admin_set_profile(uuid, app_role, boolean) to authenticated;

-- ============================================================================
-- Done. Next: seed a SUPERADMIN (0002_seed_superadmin.sql).
-- ============================================================================
