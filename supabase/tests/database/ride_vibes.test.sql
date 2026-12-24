-- Ride vibe and No-drop, and an organizer's club page
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated');

select is_empty($$ select 1 from public.disciplines where lower(name) = 'social ride' $$, 'Social ride is no longer a subtype');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

create temp table ride as select public.admin_save_event(jsonb_build_object('type', 'ride', 'title', 'Test Trails',
  'start_date', '2027-03-02', 'vibe', 'social', 'no_drop', true)) as id;
create function pg_temp.save(form jsonb) returns uuid language sql as
$$ select public.admin_save_event(jsonb_build_object('id', (select id from ride), 'type', 'ride', 'title', 'Test Trails', 'start_date', '2027-03-02') || form) $$;
create function pg_temp.now() returns text language sql as
$$ select concat_ws('/', coalesce(vibe, '-'), no_drop) from public.events where id = (select id from ride) $$;

select is(pg_temp.now(), 'social/t', 'A ride can be social and no-drop');
select pg_temp.save('{"vibe":"spicy","no_drop":true}');
select is(pg_temp.now(), 'spicy/t', 'So can a spicy one');
select pg_temp.save('{"vibe":"extra_spicy","no_drop":false}');
select is(pg_temp.now(), 'extra_spicy/f', 'Spicy has a second level');
select pg_temp.save('{}');
select is(pg_temp.now(), '-/f', 'Neither is set unless it says so');
select throws_ok($$ select pg_temp.save('{"vibe":"mild"}') $$, '23514', null, 'Only known vibes are allowed');

-- Mixed rides
select pg_temp.save('{"vibe":"mixed","pace_groups":[{"name":"A","vibe":"spicy"},{"name":"B","vibe":"social"}]}');
select is((select string_agg(vibe, ',' order by sort) from public.pace_groups where event_id = (select id from ride)),
  'spicy,social', 'Each pace group of a mixed ride has its own vibe');
select throws_ok($$ select pg_temp.save('{"vibe":"mixed","pace_groups":[{"name":"A","vibe":"mixed"}]}') $$,
  '23514', null, 'A pace group itself can not be mixed');

select pg_temp.save('{"type":"race","vibe":"social","no_drop":true}');
select is(pg_temp.now(), '-/f', 'Races have neither');

-- Group runs
select pg_temp.save('{"type":"run","vibe":"social","no_drop":true,"cafe_stop":true,"options":[{"key":"o","name":"5 mi","distance_km":8}],"pace_groups":[{"option_key":"o","name":"Easy"}]}');
select is(pg_temp.now(), 'social/t', 'A run has a vibe and No-drop too');
select ok((select cafe_stop from public.events where id = (select id from ride)), 'And a cafe stop');
insert into public.rsvps (event_id, member_id, response, pace_group_id)
select (select id from ride), auth.uid(), 'going', id from public.pace_groups where event_id = (select id from ride);
select isnt((select option_id from public.rsvps where event_id = (select id from ride)), null, 'Runners choose a pace group and distance');
select throws_ok($$ update public.rsvps set response = 'registered' where event_id = (select id from ride) $$,
  'P0001', 'Ride and run RSVPs are going, maybe or not going.', 'Runners reply as riders do');
delete from public.rsvps where event_id = (select id from ride);
select throws_ok($$ select pg_temp.save('{"type":"swim"}') $$, '23514', null, 'Only known kinds of event are allowed');

-- Club pages
select lives_ok($$ insert into public.organizers (name, ridewithgps_url) values ('Test Club', 'https://ridewithgps.com/clubs/1') $$,
  'An admin can add a club page');
select throws_ok($$ update public.organizers set ridewithgps_url = 'javascript:alert(1)' where name = 'Test Club' $$,
  '23514', null, 'It has to be a web address');

reset role;
select throws_ok($$ update public.events set type = 'race', cafe_stop = false, vibe = 'social' where id = (select id from ride) $$,
  '23514', null, 'The database refuses a social race');
select throws_ok($$ update public.events set type = 'race', cafe_stop = false, vibe = null, no_drop = true where id = (select id from ride) $$,
  '23514', null, 'And a no-drop race');

select * from finish();
rollback;
