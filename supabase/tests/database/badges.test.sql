-- Checks badges (see the badges migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(60);

insert into public.invites (email, full_name, role) values
  ('max@example.com', 'Max Member', 'member'),
  ('zoe@example.com', 'Zoe Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000b9', 'max@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c9', 'zoe@example.com', 'authenticated', 'authenticated');
update public.members set wtfnb = true where id = '00000000-0000-0000-0000-0000000000b9';

create function pg_temp.id(n int) returns uuid language sql as
$$ select ('0bad0000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.max() returns uuid language sql as $$ select '00000000-0000-0000-0000-0000000000b9'::uuid $$;
create function pg_temp.events(as_others boolean default true) returns int language sql as
$$ select (public.member_badges(pg_temp.max(), as_others)->>'events')::int $$;
create function pg_temp.firsts(as_others boolean default true) returns text language sql as
$$ select string_agg(f->>'title', ', ' order by f->>'title')
   from jsonb_array_elements(public.member_badges(pg_temp.max(), as_others)->'firsts') f $$;

insert into public.event_series (id, rrule, start_date, end_date, local_start_time)
select pg_temp.id(n), 'FREQ=WEEKLY;BYDAY=MO', current_date - 60, current_date + 60, '18:00' from generate_series(90, 92) n;
insert into public.events (id, type, title, starts_at, series_id, wtfnb_only) values
  (pg_temp.id(1), 'ride', 'Test Loop', now() - interval '30 days', pg_temp.id(90), false),
  (pg_temp.id(2), 'ride', 'Test Loop', now() - interval '23 days', pg_temp.id(90), false),
  (pg_temp.id(3), 'ride', 'Test Loop', now() + interval '5 days', pg_temp.id(90), false),
  (pg_temp.id(4), 'ride', 'Test WTFNB Loop', now() - interval '20 days', pg_temp.id(91), true),
  (pg_temp.id(5), 'ride', 'Test WTFNB Loop', now() - interval '13 days', pg_temp.id(91), true),
  -- The same ride, split off into its own series later on
  (pg_temp.id(6), 'ride', 'Test Loop', now() - interval '9 days', pg_temp.id(92), false),
  (pg_temp.id(7), 'ride', 'Test Loop', now() - interval '2 days', pg_temp.id(92), false);

-- Past events can't take replies any more, so skip the checks for these.
set local session_replication_role = replica;
insert into public.rsvps (event_id, member_id, response) values
  (pg_temp.id(1), pg_temp.max(), 'going'),
  (pg_temp.id(2), pg_temp.max(), 'maybe'),
  (pg_temp.id(3), pg_temp.max(), 'going'),
  (pg_temp.id(4), pg_temp.max(), 'going'),
  (pg_temp.id(6), pg_temp.max(), 'going');
set local session_replication_role = origin;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c9","role":"authenticated"}', true);
select is(pg_temp.events(), 0, 'Saying you''ll go doesn''t count');
reset role;
insert into public.attendance (event_id, member_id, attended, added_by) values (pg_temp.id(1), pg_temp.max(), true, '00000000-0000-0000-0000-0000000000c9');
set local role authenticated;
select is(pg_temp.events(), 0, 'Nor does being added by an admin');
reset role;
update public.attendance set added_by = null where event_id = pg_temp.id(1);
insert into public.attendance (event_id, member_id, attended) values (pg_temp.id(4), pg_temp.max(), true), (pg_temp.id(6), pg_temp.max(), true);
set local role authenticated;
select is(pg_temp.events(), 3, 'Others see how many events they went to, WTFNB+ ones too, but once they confirm');
select is(pg_temp.firsts(), 'Test Loop, Test WTFNB Loop', 'And their first dates, but not when a series was only split');
select is(pg_temp.events(false), 3, 'Asking for everything about someone else gets the same number');
select is(pg_temp.firsts(false), 'Test Loop, Test WTFNB Loop', 'And the same first dates');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b9","role":"authenticated"}', true);
select is(pg_temp.events(false), 3, 'Your own count has them all');
select is(pg_temp.firsts(false), 'Test Loop, Test WTFNB Loop', 'And so do your own first dates');
select is(pg_temp.events(), 3, 'Your profile shows what others see');

reset role;
insert into public.attendance (event_id, member_id, attended) values
  (pg_temp.id(2), pg_temp.max(), true), (pg_temp.id(1), pg_temp.max(), false)
on conflict (event_id, member_id) do update set attended = excluded.attended;
set local role authenticated;
select is(pg_temp.events(), 3, 'Saying you were there counts, and saying you couldn''t make it doesn''t');
select is(pg_temp.firsts(), 'Test WTFNB Loop', 'No first date without being there');

reset role;
update public.attendance set attended = true where event_id = pg_temp.id(1);
update public.events set canceled_at = now() where id = pg_temp.id(6);
set local role authenticated;
select is(pg_temp.events(), 3, 'Canceled events don''t count');

reset role;
update public.events set audience = 'admins' where id = pg_temp.id(2);
set local role authenticated;
select is(pg_temp.events(), 2, 'Admins only events don''t count for others');
select is(pg_temp.events(false), 2, 'Nor for yourself');

reset role;
insert into public.events (id, type, title, starts_at, ends_at) values
  (pg_temp.id(20), 'camp', 'Test Camp', now() - interval '6 days', now() - interval '4 days');
insert into public.events (id, type, title, starts_at, camp_id) values
  (pg_temp.id(21), 'ride', 'Test Camp Ride', now() - interval '5 days', pg_temp.id(20));
set local session_replication_role = replica;
insert into public.rsvps (event_id, member_id, response) values
  (pg_temp.id(20), pg_temp.max(), 'going'), (pg_temp.id(21), pg_temp.max(), 'going');
insert into public.attendance (event_id, member_id, attended) values (pg_temp.id(20), pg_temp.max(), true), (pg_temp.id(21), pg_temp.max(), true);
set local session_replication_role = origin;
set local role authenticated;
select is(pg_temp.events(), 3, 'A camp and its rides count once');

-- Leading and sweeping
create function pg_temp.helped(as_others boolean default true) returns text language sql as
$$ select concat_ws(' ', b->>'leads', b->>'sweeps') from public.member_badges(pg_temp.max(), as_others) b $$;
reset role;
insert into public.events (id, type, title, starts_at, wtfnb_only, organizer_id)
select pg_temp.id(n), 'ride', 'Led ' || n, now() - interval '3 days', n = 52, (select id from public.organizers where is_team)
from generate_series(50, 53) n;
set local session_replication_role = replica;
insert into public.pace_groups (event_id, name, lead_id, sweep_id) values
  (pg_temp.id(50), 'A', pg_temp.max(), null), (pg_temp.id(50), 'B', pg_temp.max(), null),
  (pg_temp.id(51), 'A', null, pg_temp.max()), (pg_temp.id(52), 'A', pg_temp.max(), null),
  (pg_temp.id(53), 'A', pg_temp.max(), null);
insert into public.attendance (event_id, member_id, attended) values (pg_temp.id(53), pg_temp.max(), false);
set local session_replication_role = origin;
set local role authenticated;
select is(pg_temp.helped(false), '0 0', 'Leading and sweeping need confirming too');
reset role;
insert into public.attendance (event_id, member_id, attended) select pg_temp.id(n), pg_temp.max(), true from generate_series(50, 52) n;
set local role authenticated;
select is(pg_temp.helped(false), '2 1', 'Leading two groups at once counts once, and not if you couldn''t make it');
select is(pg_temp.helped(), '2 1', 'WTFNB+ rides you led count for others too');
select is(pg_temp.events(), 6, 'And count as events once confirmed');
reset role;
delete from public.events where id in (pg_temp.id(50), pg_temp.id(51), pg_temp.id(52), pg_temp.id(53));
set local role authenticated;
select is(pg_temp.helped(false), '0 0', 'And none is none');

-- A bit of everything, as Zoe, who has been to nothing yet
create function pg_temp.mix(as_others boolean default false) returns text language sql as
$$ select concat_ws(' ', b->>'kinds', b->>'months', b->>'bestWeek', b->>'camps', b->>'ideas')
   from public.member_badges('00000000-0000-0000-0000-0000000000c9', as_others) b $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c9","role":"authenticated"}', true);
select is(pg_temp.mix(), '0 0 0 0 0', 'Nothing to start with');
reset role;
-- 2024-03-04 is a Monday. The last one is Sunday evening here, but Monday in UTC.
insert into public.events (id, type, title, starts_at, wtfnb_only) values
  (pg_temp.id(60), 'ride', 'Mix 1', '2024-03-04 18:00 America/Los_Angeles', false),
  (pg_temp.id(61), 'run', 'Mix 2', '2024-03-06 18:00 America/Los_Angeles', false),
  (pg_temp.id(62), 'off_bike', 'Mix 3', '2024-03-10 18:00 America/Los_Angeles', false),
  (pg_temp.id(63), 'race', 'Mix 4', '2024-03-11 09:00 America/Los_Angeles', true),
  (pg_temp.id(64), 'community', 'Mix 5', '2023-04-30 20:00 America/Los_Angeles', false);
insert into public.attendance (event_id, member_id, attended)
select pg_temp.id(n), '00000000-0000-0000-0000-0000000000c9', true from generate_series(60, 64) n;
set local role authenticated;
select is(pg_temp.mix(), '4 2 3 0 0', 'All four kinds, months and weeks by the clock here');
select is(pg_temp.mix(true), '4 2 3 0 0', 'And a WTFNB+ race counts for others');
reset role;
insert into public.attendance (event_id, member_id, attended) values
  (pg_temp.id(20), '00000000-0000-0000-0000-0000000000c9', true), (pg_temp.id(21), '00000000-0000-0000-0000-0000000000c9', true);
set local role authenticated;
select is(split_part(pg_temp.mix(), ' ', 4), '1', 'A camp and its rides are one camp');
reset role;
delete from public.attendance where event_id = pg_temp.id(20);
set local role authenticated;
select is(split_part(pg_temp.mix(), ' ', 4), '1', 'Only going to one of its rides counts too');
reset role;
insert into public.event_suggestions (member_id, form, status, decided_at, event_id) values
  ('00000000-0000-0000-0000-0000000000c9', '{"title":"One"}', 'approved', now(), pg_temp.id(3)),
  ('00000000-0000-0000-0000-0000000000c9', '{"title":"Two"}', 'approved', now(), pg_temp.id(63)),
  ('00000000-0000-0000-0000-0000000000c9', '{"title":"Three"}', 'declined', now(), null);
insert into public.event_suggestions (member_id, form) values ('00000000-0000-0000-0000-0000000000c9', '{"title":"Four"}');
set local role authenticated;
select is(split_part(pg_temp.mix(), ' ', 5), '2', 'Suggestions on the calendar count, not declined or waiting ones');
select is(split_part(pg_temp.mix(true), ' ', 5), '2', 'One for a WTFNB+ event counts for others too');
reset role;
update public.events set canceled_at = now() where id = pg_temp.id(3);
set local role authenticated;
select is(split_part(pg_temp.mix(), ' ', 5), '1', 'Nor a canceled one');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b9","role":"authenticated"}', true);
select is(pg_temp.mix(false), pg_temp.mix(true), 'Someone else asking for everything gets no more');

-- Bikepacking, as Max
create function pg_temp.trips() returns text language sql as
$$ select public.member_badges(pg_temp.max(), false)->>'bikepacking' $$;
select is(pg_temp.trips(), '0', 'No bikepacking yet');
reset role;
insert into public.events (id, type, title, starts_at, ends_at, discipline_id)
select pg_temp.id(70), 'ride', 'Test Overnighter', now() - interval '40 days', now() - interval '39 days', id
from public.disciplines where name = 'Bikepacking' and parent_id is null;
insert into public.attendance (event_id, member_id, attended) values (pg_temp.id(70), pg_temp.max(), true);
set local role authenticated;
select is(pg_temp.trips(), '1', 'A bikepacking trip counts');
reset role;
delete from public.events where id = pg_temp.id(70);
set local role authenticated;

-- Races, as Max
reset role;
insert into public.events (id, type, title, starts_at) values
  (pg_temp.id(30), 'race', 'Test CX', now() - interval '3 days'),
  (pg_temp.id(31), 'race', 'Test Crit', now() - interval '3 days'),
  (pg_temp.id(32), 'race', 'Old Crit', now() - interval '30 days');
insert into public.events (id, type, title, starts_at, wtfnb_only) values
  (pg_temp.id(33), 'race', 'Test WTFNB Crit', now() - interval '3 days', true);
insert into public.event_options (id, event_id, name) values
  (pg_temp.id(40), pg_temp.id(30), 'Cat 4'), (pg_temp.id(41), pg_temp.id(30), 'Singlespeed'), (pg_temp.id(42), pg_temp.id(31), 'Cat 4');
create function pg_temp.race(n int, places jsonb) returns void language sql as
$$ select public.save_race_feedback(pg_temp.id(n), null, '', '[]', places) $$;
create function pg_temp.tally(as_others boolean default true) returns text language sql as
$$ select concat_ws(' ', b->>'finishes', b->>'podiums', b->>'wins', jsonb_array_length(b->'results'))
   from public.member_badges(pg_temp.max(), as_others) b $$;
set local role authenticated;
select lives_ok($$ select pg_temp.race(30, jsonb_build_array(
  jsonb_build_object('option', pg_temp.id(40), 'finished', true, 'place', 1), jsonb_build_object('option', pg_temp.id(41), 'finished', true, 'place', 12))) $$,
  'A result in each category');
select lives_ok($$ select pg_temp.race(31, '[{"option": null, "finished": true, "place": 3}]') $$, 'Or one with no category');
select is(pg_temp.tally(false), '3 2 1 3', 'Finishes, podiums, wins and the list');
select is(pg_temp.events(), 5, 'A result says you were there');
select throws_ok($$ select public.set_attendance(pg_temp.id(31), false) $$, 'P0001', 'You rated this event, so you were there.', 'So you can''t also have missed it');
select throws_ok($$ select pg_temp.race(31, jsonb_build_array(jsonb_build_object('option', pg_temp.id(40), 'finished', true, 'place', 1))) $$,
  'P0001', 'That category isn''t part of this race any more. Reload the page and try again.', 'Not a category from another race');
select throws_ok($$ select pg_temp.race(31, '[{"option": null, "finished": true, "place": 0}]') $$, 'P0001', 'A place is a number from 1 to 999.', 'No place 0');
select throws_ok($$ select pg_temp.race(32, '[{"option": null, "finished": true, "place": 1}]') $$, 'P0001', 'Ratings close 14 days after an event.', 'Not once ratings have closed');
select throws_ok($$ select pg_temp.race(20, '[{"option": null, "finished": true, "place": 1}]') $$, 'P0001', 'Only races have results.', 'Only for races');
select throws_ok($$ insert into public.race_results (event_id, member_id, finished) values (pg_temp.id(31), pg_temp.max(), true) $$,
  '42501', null, 'And only through the app''s rules');
select lives_ok($$ select pg_temp.race(33, '[{"option": null, "finished": true, "place": 2}]') $$, 'A WTFNB+ race');
select is(pg_temp.tally(false), '4 3 1 4', 'Counts for yourself');
select is(pg_temp.tally(), '4 3 1 4', 'And in what others see');
select lives_ok($$ select pg_temp.race(31, '[{"option": null, "finished": false, "place": 1}]') $$, 'Not finishing');
select is(pg_temp.tally(false), '3 2 1 4', 'Is in your own list, but isn''t a finish or a win');
select lives_ok($$ select pg_temp.race(31, '[{"option": null, "finished": true, "place": null}]') $$, 'Finishing without knowing the place');
select is(pg_temp.tally(false), '4 2 1 4', 'Counts as a finish');
select lives_ok($$ select pg_temp.race(31, '[{"option": null, "finished": true, "place": 5, "seconds": 3765}]') $$, 'A result can have a time');
select is((select r->>'seconds' from jsonb_array_elements(public.member_badges(pg_temp.max(), false)->'results') r where r->>'title' = 'Test Crit'), '3765', 'Which is in your own list');
select lives_ok($$ select pg_temp.race(31, '[{"option": null, "finished": false, "seconds": 3765}]') $$, 'Not finishing');
select is((select seconds from public.race_results where event_id = pg_temp.id(31)), null, 'Leaves no time');
select throws_ok($$ select pg_temp.race(31, '[{"option": null, "finished": true, "seconds": 400000}]') $$, 'P0001', 'That time isn''t possible. Check the hours, minutes and seconds.', 'No endless races');
select lives_ok($$ select pg_temp.race(31, '[]') $$, 'A result can be taken back');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c9","role":"authenticated"}', true);
select is(pg_temp.tally(), '3 2 1 3', 'Teammates see the results too');
select is((select count(*)::int from public.race_results where member_id = pg_temp.max()), 3, 'And each one on its race');
select is((select count(*)::int from public.event_ratings where member_id = pg_temp.max()), 0, 'But never someone''s rating');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d9","role":"authenticated"}', true);
select is(public.member_badges(pg_temp.max()), null, 'Someone who isn''t a member sees nothing');
select is((select count(*)::int from public.race_results), 0, 'Nor any results');
set local role anon;
select throws_ok($$ select public.member_badges(gen_random_uuid()) $$, '42501', null, 'Nor does anyone signed out');

select * from finish();
rollback;
