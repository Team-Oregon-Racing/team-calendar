-- Checks "Keep OBRA's version" for duplicates (see the keep_obra_version migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

insert into public.invites (email, full_name, role) values
  ('ada@example.com', 'Ada Admin', 'admin'),
  ('max@example.com', 'Max Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ada@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b9', 'max@example.com', 'authenticated', 'authenticated');

insert into public.events (id, type, title, starts_at, source, obra_id, description) values
  ('00000000-0000-0000-0000-00000000e001', 'race', 'Hand Entered', now() + interval '40 days', 'manual', null, 'Tent by turn 2'),
  ('00000000-0000-0000-0000-00000000e002', 'race', 'From OBRA', now() + interval '40 days', 'obra', 999001, ''),
  ('00000000-0000-0000-0000-00000000e003', 'ride', 'Hand Entered Ride', now() + interval '40 days', 'manual', null, '');
insert into public.event_options (id, event_id, name) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000e001', 'Cat 3');
insert into public.rsvps (id, event_id, member_id, response, racing, spectating) values
  ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000b9', 'registered', true, false),
  ('00000000-0000-0000-0000-00000000c002', '00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000a9', 'going', false, true),
  ('00000000-0000-0000-0000-00000000c003', '00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000a9', 'considering', true, false);
insert into public.rsvp_categories values ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-00000000f001');
insert into public.rsvps (event_id, member_id, response) values
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-0000000000b9', 'going');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b9","role":"authenticated"}', true);
select throws_ok($$ select public.admin_keep_obra('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000e002') $$,
  'P0001', 'Only admins can change events.', 'A member cannot do this');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);
select throws_like($$ select public.admin_keep_obra('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-00000000e002') $$,
  '%different kinds of event%', 'Replies to a ride cannot move to a race');
select throws_like($$ select public.admin_keep_obra('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-00000000e001') $$,
  'One of these events has changed%', 'The imported race can never be the one deleted');
select lives_ok($$ select public.admin_keep_obra('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000e002') $$,
  'An admin can keep the OBRA version');
select is((select count(*)::int from public.events where id = '00000000-0000-0000-0000-00000000e001'), 0, 'The hand-entered event is gone');
select is((select title || '|' || pinned_fields::text from public.events where id = '00000000-0000-0000-0000-00000000e002'), 'From OBRA|{}', 'The imported race is unchanged');
select is((select response from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e002' and member_id = '00000000-0000-0000-0000-0000000000b9'),
  'registered', 'Replies move over');
select is((select response from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e002' and member_id = '00000000-0000-0000-0000-0000000000a9'),
  'considering', 'Someone who replied to both keeps their reply on the OBRA race');
select is((select count(*)::int from public.obra_skipped where obra_id = 999001), 0, 'The race keeps syncing');

reset role;
select * from finish();
rollback;
