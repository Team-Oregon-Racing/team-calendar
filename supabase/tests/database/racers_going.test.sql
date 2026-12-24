-- Checks which replies racers can give (see the racers_going migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into public.invites (email, full_name, role) values ('rae@example.com', 'Rae Racer', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000c9', 'rae@example.com', 'authenticated', 'authenticated');
insert into public.events (id, type, title, starts_at) values
  ('00000000-0000-0000-0000-00000000e101', 'race', 'Test Race', now() + interval '20 days');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c9","role":"authenticated"}', true);

select lives_ok($$ insert into public.rsvps (event_id, member_id, response, racing)
  values ('00000000-0000-0000-0000-00000000e101', '00000000-0000-0000-0000-0000000000c9', 'going', true) $$,
  'A racer can be going without having registered');
select lives_ok($$ update public.rsvps set response = 'registered' where event_id = '00000000-0000-0000-0000-00000000e101' $$,
  'A racer can be registered');
select lives_ok($$ update public.rsvps set response = 'considering' where event_id = '00000000-0000-0000-0000-00000000e101' $$,
  'A racer can be considering');
select throws_ok($$ update public.rsvps set response = 'maybe' where event_id = '00000000-0000-0000-0000-00000000e101' $$,
  'P0001', 'Racers are registered, going or considering.', 'A racer who might go is considering, not maybe');
select throws_ok($$ update public.rsvps set racing = false, spectating = true, response = 'registered' where event_id = '00000000-0000-0000-0000-00000000e101' $$,
  'P0001', 'Volunteers and spectators are going or maybe.', 'Only racers can be registered');

reset role;
select * from finish();
rollback;
