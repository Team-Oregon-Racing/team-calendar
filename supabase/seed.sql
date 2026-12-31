-- Sample data for local development and staging testing.
-- Every person here is made up. Never put real member data in this file:
-- the repository is public.
--
-- Loaded automatically by `npx supabase db reset`, followed by the sample
-- events in sample_events.sql.

-- ---------------------------------------------------------------------------
-- Test personas (match the "Test as" switcher)
-- ---------------------------------------------------------------------------

insert into public.invites (email, full_name, role) values
  ('alex.admin@example.com', 'Alex Admin', 'admin'),
  ('lee.lead@example.com', 'Lee Lead', 'admin'),
  ('eve.events@example.com', 'Eve Events', 'event_manager'),
  ('sam.sweep@example.com', 'Sam Sweep', 'member'),
  ('riley.racer@example.com', 'Riley Racer', 'member'),
  ('morgan.member@example.com', 'Morgan Member', 'member'),
  ('wren.wtfnb@example.com', 'Wren WTFNB', 'member'),
  -- Invited but has not signed in yet
  ('nia.new@example.com', 'Nia New', 'member');

-- Auth accounts. Signing in locally sends the magic link to Mailpit
-- (http://127.0.0.1:54324), not to a real inbox.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated', p.email, '',
  now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', '', '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'alex.admin@example.com'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'lee.lead@example.com'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, 'sam.sweep@example.com'),
  ('a0000000-0000-0000-0000-000000000004'::uuid, 'riley.racer@example.com'),
  ('a0000000-0000-0000-0000-000000000005'::uuid, 'morgan.member@example.com'),
  ('a0000000-0000-0000-0000-000000000006'::uuid, 'wren.wtfnb@example.com'),
  ('a0000000-0000-0000-0000-000000000007'::uuid, 'eve.events@example.com')
) as p (id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from auth.users u
where u.email like '%@example.com';

update public.members set wtfnb = true
where email in ('wren.wtfnb@example.com', 'alex.admin@example.com');
update public.members set units = 'km' where email = 'riley.racer@example.com';
