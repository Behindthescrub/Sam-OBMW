-- ============================================================================
-- Sam-OBMW · 0002_seed.sql
-- Seeds: SUPERADMIN (web console), one demo OWNER + shop, one demo USER,
-- products, customers, bills and payments with backdated timestamps so the
-- dashboards/reports have data on first launch.
--
-- ⚠️  These are bootstrap credentials — change them after first login!
--     SUPERADMIN  admin@samobmw.app / SuperAdmin#2026
--     OWNER       owner@samobmw.app / Owner#2026
--     USER        user@samobmw.app   / User#2026
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) auth.users (GoTrue-compatible rows; bcrypt cost 10 like GoTrue)
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data,
  -- GoTrue's Go struct scans these as non-nullable strings; leaving them NULL
  -- makes every password login for the row 500 ("Database error querying schema").
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values
  ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
   'admin@samobmw.app', crypt('SuperAdmin#2026', gen_salt('bf', 10)), now(), now(), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Sam (Super Admin)"}',
   '', '', '', '', '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
   'owner@samobmw.app', crypt('Owner#2026', gen_salt('bf', 10)), now(), now(), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Ramesh Gupta"}',
   '', '', '', '', '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
   'user@samobmw.app', crypt('User#2026', gen_salt('bf', 10)), now(), now(), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Rahul Kumar","phone":"9876543210"}',
   '', '', '', '', '', '', '', '')
on conflict do nothing;

-- identities rows (GoTrue requires these for password login)
insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email,
                          'email_verified', true, 'phone_verified', false),
       'email', now(), now(), now()
from auth.users u
where u.email in ('admin@samobmw.app','owner@samobmw.app','user@samobmw.app')
  and not exists (select 1 from auth.identities i where i.user_id = u.id);

-- profiles are auto-created by the on_auth_user_created trigger; set roles now
update public.profiles set role = 'SUPERADMIN', full_name = 'Sam (Super Admin)', phone = '9000000001'
 where id = (select id from auth.users where email = 'admin@samobmw.app');

update public.profiles set role = 'OWNER', full_name = 'Ramesh Gupta', phone = '9000000002'
 where id = (select id from auth.users where email = 'owner@samobmw.app');

update public.profiles set role = 'USER', full_name = 'Rahul Kumar', phone = '9876543210'
 where id = (select id from auth.users where email = 'user@samobmw.app');

-- ---------------------------------------------------------------------------
-- 2) Demo shop (ACTIVE so billing works immediately)
-- ---------------------------------------------------------------------------
insert into public.shops (id, owner_id, name, upi_id, phone, address, status)
values (
  '11111111-1111-1111-1111-111111111111',
  (select id from auth.users where email = 'owner@samobmw.app'),
  'Royal Paan & Smoke', 'royalpaan@upi', '9000000002', 'Main Road, Bhopal', 'ACTIVE'
)
on conflict do nothing;

update public.profiles
   set shop_id = '11111111-1111-1111-1111-111111111111'
 where id = (select id from auth.users where email = 'owner@samobmw.app');

-- ---------------------------------------------------------------------------
-- 3) Products
-- ---------------------------------------------------------------------------
insert into public.products (id, shop_id, name, price, track_stock, stock, low_at, is_active) values
  ('aaaa0001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Cigarette (small)',   15, true, 42, 10, true),
  ('aaaa0001-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Cigarette (regular)',25, true,  8, 10, true),
  ('aaaa0001-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Maggi',               40, true, 25,  6, true),
  ('aaaa0001-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Masala Maggi',        60, true,  4,  6, true),
  ('aaaa0001-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'Meetha Paan',         25, false, 0,  0, true),
  ('aaaa0001-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'Chai',                15, false, 0,  0, true),
  ('aaaa0001-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', 'Cold Drink',          40, true, 12,  6, true)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 4) Customers (Rahul is linked to the demo USER account)
-- ---------------------------------------------------------------------------
insert into public.customers (id, shop_id, user_id, display_name, phone) values
  ('cccc0001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   (select id from auth.users where email = 'user@samobmw.app'), 'Rahul Kumar', '9876543210'),
  ('cccc0001-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', null, 'Anita Devi', '9812345678'),
  ('cccc0001-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', null, 'Sonu (chai wala)', '9700112233')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 5) Bills + payments, backdated for reports (inserted as postgres; RLS off)
-- ---------------------------------------------------------------------------
insert into public.bills (id, shop_id, customer_id, total, items, created_by, created_at) values
  ('bbbb0001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'cccc0001-0000-0000-0000-000000000001', 55,
   '[{"name":"Cigarette (small)","price":15,"qty":2,"product_id":"aaaa0001-0000-0000-0000-000000000001"},{"name":"Chai","price":15,"qty":1,"product_id":"aaaa0001-0000-0000-0000-000000000006"}]'::jsonb,
   (select id from auth.users where email = 'owner@samobmw.app'), now() - interval '6 days'),
  ('bbbb0001-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'cccc0001-0000-0000-0000-000000000002', 100,
   '[{"name":"Masala Maggi","price":60,"qty":1,"product_id":"aaaa0001-0000-0000-0000-000000000004"},{"name":"Maggi","price":40,"qty":1,"product_id":"aaaa0001-0000-0000-0000-000000000003"}]'::jsonb,
   (select id from auth.users where email = 'owner@samobmw.app'), now() - interval '4 days'),
  ('bbbb0001-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'cccc0001-0000-0000-0000-000000000001', 40,
   '[{"name":"Cold Drink","price":40,"qty":1,"product_id":"aaaa0001-0000-0000-0000-000000000007"}]'::jsonb,
   (select id from auth.users where email = 'owner@samobmw.app'), now() - interval '2 days'),
  ('bbbb0001-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'cccc0001-0000-0000-0000-000000000003', 30,
   '[{"name":"Chai","price":15,"qty":2,"product_id":"aaaa0001-0000-0000-0000-000000000006"}]'::jsonb,
   (select id from auth.users where email = 'owner@samobmw.app'), now() - interval '1 days')
on conflict do nothing;

insert into public.payments (id, shop_id, customer_id, amount, method, note, created_by, created_at) values
  ('dddd0001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'cccc0001-0000-0000-0000-000000000001', 50, 'cash', 'part payment',
   (select id from auth.users where email = 'owner@samobmw.app'), now() - interval '1 days'),
  ('dddd0001-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'cccc0001-0000-0000-0000-000000000002', 60, 'upi', '',
   (select id from auth.users where email = 'owner@samobmw.app'), now() - interval '3 days')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 6) Audit entries for the seeding itself
-- ---------------------------------------------------------------------------
insert into public.audit_logs (actor_id, actor_role, action, target_type, target_id, detail)
select id, 'SUPERADMIN', 'seed.bootstrap', 'platform', 'seed', jsonb_build_object('note','initial demo data')
  from auth.users where email = 'admin@samobmw.app'
on conflict do nothing;
