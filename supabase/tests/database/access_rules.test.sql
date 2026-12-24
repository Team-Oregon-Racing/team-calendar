-- Checks that the database access rules do what the plan says.
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(32);

-- ---------------------------------------------------------------------------
-- Made-up people (never real members)
-- ---------------------------------------------------------------------------

insert into public.invites (email, full_name, role) values
  ('alex@example.com', 'Alex Admin', 'admin'),
  ('morgan@example.com', 'Morgan Member', 'member'),
  ('wren@example.com', 'Wren WTFNB', 'member');

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'alex@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'Morgan@Example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c3', 'wren@example.com', 'authenticated', 'authenticated');

update public.members set wtfnb = true where id = '00000000-0000-0000-0000-0000000000c3';

select throws_ok(
  $$ insert into auth.users (id, email, aud, role)
     values ('00000000-0000-0000-0000-0000000000d4', 'stranger@example.com', 'authenticated', 'authenticated') $$,
  'P0001', 'This email has not been invited to the Team Oregon calendar.',
  'An email that was not invited cannot get an account'
);

select is(
  (select role from public.members where id = '00000000-0000-0000-0000-0000000000a1'),
  'admin', 'Accepting an invite creates the member with the invited role'
);

-- Events used below
insert into public.events (id, type, title, starts_at) values
  ('10000000-0000-0000-0000-000000000001', 'ride', 'Tuesday ride', now() + interval '2 days'),
  ('10000000-0000-0000-0000-000000000002', 'race', 'Omnium', now() + interval '10 days'),
  ('10000000-0000-0000-0000-000000000003', 'off_bike', 'Pub night', now() + interval '5 days'),
  ('10000000-0000-0000-0000-000000000004', 'ride', 'WTFNB+ ride', now() + interval '3 days');
update public.events set wtfnb_only = true where id = '10000000-0000-0000-0000-000000000004';
update public.events set organizer_id = (select id from public.organizers where is_team);
update public.events set canceled_at = now() where id = '10000000-0000-0000-0000-000000000003';

insert into public.event_options (id, event_id, name, distance_km) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '60 km', 60),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Sat road race', null),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'Sun crit', null);

insert into public.pace_groups (id, event_id, option_id, name) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', 'A group');

-- Totals as the database owner sees them, to compare against below.
-- (The database may also hold sample data from seed.sql.)
select set_config('test.members', (select count(*) from public.members)::text, true);
select set_config('test.events', (select count(*) from public.events where audience is distinct from 'admins')::text, true);
select set_config('test.invites', (select count(*) from public.invites)::text, true);

-- ---------------------------------------------------------------------------
-- Signed-out visitors
-- ---------------------------------------------------------------------------

set local role anon;
select throws_ok($$ select * from public.events $$, '42501', null, 'Signed-out visitors cannot read events');
select throws_ok($$ select * from public.members $$, '42501', null, 'Signed-out visitors cannot read members');
reset role;

-- ---------------------------------------------------------------------------
-- Morgan, an ordinary member
-- ---------------------------------------------------------------------------

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);

select is((select count(*)::int from public.members), current_setting('test.members')::int, 'Members can see the member list');
select throws_ok($$ select email from public.members $$, '42501', null, 'Members cannot see emails');
select is((select count(*)::int from public.admin_member_emails()), 0, 'Members get no emails from the admin email list');
select is((select count(*)::int from public.member_secrets), 1, 'Members see only their own calendar token');
select is((select count(*)::int from public.invites), 0, 'Members cannot see invites');
select is((select count(*)::int from public.events), current_setting('test.events')::int, 'Members can see every event except admins only ones, including WTFNB+ only ones');

select throws_ok(
  $$ update public.members set role = 'admin' where id = '00000000-0000-0000-0000-0000000000b2' $$,
  'P0001', 'Only admins can change roles, emails or membership.',
  'Members cannot make themselves admin'
);
select lives_ok(
  $$ update public.members set units = 'km', wtfnb = false where id = '00000000-0000-0000-0000-0000000000b2' $$,
  'Members can change their own units and WTFNB+ setting'
);
select is_empty(
  $$ update public.members set full_name = 'Changed' where id = '00000000-0000-0000-0000-0000000000a1' returning 1 $$,
  'Members cannot change other members'
);
select throws_ok(
  $$ insert into public.events (type, title, starts_at) values ('ride', 'Sneaky ride', now()) $$,
  '42501', null, 'Members cannot create events'
);

-- RSVPs
select lives_ok(
  $$ insert into public.rsvps (event_id, member_id, response)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2', 'maybe') $$,
  'A member can RSVP maybe to a ride without picking a pace group'
);
select lives_ok(
  $$ update public.rsvps set response = 'going', pace_group_id = '30000000-0000-0000-0000-000000000001'
     where member_id = '00000000-0000-0000-0000-0000000000b2' $$,
  'A member can change their RSVP to a pace group'
);
select is(
  (select option_id from public.rsvps where member_id = '00000000-0000-0000-0000-0000000000b2'),
  '20000000-0000-0000-0000-000000000001'::uuid,
  'Picking a pace group also picks its distance'
);
select throws_ok(
  $$ insert into public.rsvps (event_id, member_id, response)
     values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c3', 'going') $$,
  '42501', null, 'A member cannot RSVP for someone else'
);
select throws_ok(
  $$ insert into public.rsvps (event_id, member_id, response)
     values ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000b2', 'going') $$,
  'P0001', 'This event is WTFNB+ only.',
  'A member who is not WTFNB+ cannot RSVP to a WTFNB+ only event'
);
select throws_ok(
  $$ insert into public.rsvps (event_id, member_id, response)
     values ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000b2', 'going') $$,
  'P0001', 'This event has been canceled.',
  'Nobody can RSVP to a canceled event'
);
select throws_ok(
  $$ insert into public.rsvps (event_id, member_id, response)
     values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b2', 'going') $$,
  'P0001', 'Pick racing, volunteering or spectating.',
  'A race RSVP must say racing, volunteering or spectating'
);
select lives_ok(
  $$ insert into public.rsvps (id, event_id, member_id, response, racing, volunteering)
     values ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
             '00000000-0000-0000-0000-0000000000b2', 'registered', true, true) $$,
  'A member can race and volunteer at the same race'
);
select lives_ok(
  $$ insert into public.rsvp_categories (rsvp_id, option_id) values
       ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002'),
       ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003') $$,
  'A racer can enter several categories'
);

-- ---------------------------------------------------------------------------
-- Wren, a WTFNB+ member
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.rsvps (event_id, member_id, response)
     values ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000c3', 'going') $$,
  'A WTFNB+ member can RSVP to a WTFNB+ only event'
);
select is_empty(
  $$ delete from public.rsvps where member_id = '00000000-0000-0000-0000-0000000000b2' returning 1 $$,
  'A member cannot delete someone else''s RSVP'
);

-- ---------------------------------------------------------------------------
-- Alex, an admin
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select is((select count(*)::int from public.admin_member_emails()), current_setting('test.members')::int, 'Admins can see member emails');
select is((select count(*)::int from public.invites), current_setting('test.invites')::int, 'Admins can see invites');
select lives_ok(
  $$ update public.pace_groups set lead_id = '00000000-0000-0000-0000-0000000000a1'
     where id = '30000000-0000-0000-0000-000000000001' $$,
  'Admins can assign a lead'
);
select is(
  (select pace_group_id from public.rsvps
   where member_id = '00000000-0000-0000-0000-0000000000a1'
     and event_id = '10000000-0000-0000-0000-000000000001'),
  '30000000-0000-0000-0000-000000000001'::uuid,
  'Assigning a lead RSVPs them to that pace group'
);
select throws_ok(
  $$ insert into public.pace_groups (event_id, name, lead_id)
     values ('10000000-0000-0000-0000-000000000004', 'B', '00000000-0000-0000-0000-0000000000b2') $$,
  'P0001', 'Leads and sweeps on a WTFNB+ only event must be WTFNB+ members.',
  'A non-WTFNB+ member cannot lead a WTFNB+ only event'
);
select lives_ok(
  $$ update public.members set removed_at = now() where id = '00000000-0000-0000-0000-0000000000b2' $$,
  'Admins can remove a member'
);

-- Removed members lose access
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
select is((select count(*)::int from public.events), 0, 'A removed member can no longer see events');

reset role;
select * from finish();
rollback;
