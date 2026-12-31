-- Checks who events are open to, ride places and recurring events
-- (see the audience_places_series migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'), ('mel@example.com', 'Mel Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f9', 'mel@example.com', 'authenticated', 'authenticated');
create temporary table saved (id uuid);
grant all on saved to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f9","role":"authenticated"}', true);
select throws_ok(
  $$ select public.admin_save_events('[{"type":"ride","title":"Sneaky","start_date":"2027-03-02"}]') $$,
  'P0001', 'Only admins and event managers can add or change events.', 'A member cannot save dates');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

insert into saved select public.admin_save_events($j$[
  {"type":"ride","title":"Test Weekly","new_organizer":"Team Oregon","start_date":"2027-03-02","start_time":"17:30","audience":"community",
   "ride_area":"Forest Park","rollout_time":"18:00","end_name":"Food carts","end_address":"SE 1st Ave",
   "options":[{"key":"a","name":"20 mi","distance_km":32.2}],
   "pace_groups":[{"option_key":"a","name":"A group","lead_id":"00000000-0000-0000-0000-0000000000f9"}]},
  {"type":"ride","title":"Test Weekly","start_date":"2027-03-16","start_time":"17:30",
   "options":[{"key":"a","name":"20 mi","distance_km":32.2}]}
]$j$, '{"rrule":"FREQ=WEEKLY;BYDAY=TU","start_date":"2027-03-02","end_date":"2027-03-16","start_time":"17:30"}');

select is((select count(*)::int from public.events where title = 'Test Weekly'), 2, 'One event per date');
select is((select count(distinct series_id)::int from public.events where title = 'Test Weekly'), 1, 'Both dates share a series');
select is((select rrule from public.event_series s join public.events e on e.series_id = s.id where e.id = (select id from saved)),
  'FREQ=WEEKLY;BYDAY=TU', 'The repeat rule is kept');
select results_eq(
  $$ select audience, ride_area, rollout_time, end_name, end_address from public.events where id = (select id from saved) $$,
  $$ values ('community', 'Forest Park', '18:00'::time, 'Food carts', 'SE 1st Ave') $$, 'The new details are saved');
select is((select count(*)::int from public.event_options o join public.events e on e.id = o.event_id where e.title = 'Test Weekly'), 2,
  'Each date has its own distance');
-- Clocks change on March 14, 2027; both dates still start at 5:30 PM.
select results_eq(
  $$ select to_char(starts_at at time zone 'America/Los_Angeles', 'HH24:MI') from public.events where title = 'Test Weekly' order by starts_at $$,
  $$ values ('17:30'), ('17:30') $$, 'The clock time stays the same when daylight saving starts');
select is((select count(*)::int from public.rsvps r join public.events e on e.id = r.event_id where e.title = 'Test Weekly'), 1,
  'A lead is signed up only for the date they lead');

-- Add a date to the same series
select lives_ok($$ select public.admin_save_events('[{"type":"ride","title":"Test Weekly","start_date":"2027-03-23"}]',
  jsonb_build_object('id', (select series_id from public.events where id = (select id from saved)))) $$, 'A date can be added');
select is((select count(*)::int from public.events e where series_id = (select series_id from public.events where id = (select id from saved))), 3,
  'It joins the series');

-- All or nothing
select throws_ok($$ select public.admin_save_events('[{"type":"ride","title":"Half","start_date":"2027-03-02"},{"type":"ride","title":"Half"}]') $$,
  'P0001', 'Choose the date the event starts.', 'One bad date stops the save');
select is((select count(*)::int from public.events where title = 'Half'), 0, 'and nothing is saved');
select throws_ok($$ select public.admin_save_events((select jsonb_agg('{"type":"ride","title":"Many","start_date":"2027-03-02"}'::jsonb) from generate_series(1, 161))) $$,
  'P0001', 'That is more than 160 dates. Choose an earlier last date.', 'Too many dates are refused');
select throws_ok($$ select public.admin_save_event('{"type":"ride","title":"X","start_date":"2027-03-02","audience":"everyone"}') $$,
  '23514', null, 'Unknown audiences are refused');

-- Clearing
select public.admin_save_event(jsonb_build_object('id', (select id from saved), 'type', 'ride', 'title', 'Test Weekly',
  'start_date', '2027-03-02', 'start_time', '17:30'));
select results_eq(
  $$ select audience, ride_area, rollout_time, end_name from public.events where id = (select id from saved) $$,
  $$ values (null::text, null::text, null::time, null::text) $$, 'The details can be cleared');
select isnt((select series_id from public.events where id = (select id from saved)), null, 'Saving one date keeps it in the series');

reset role;
select * from finish();
rollback;
