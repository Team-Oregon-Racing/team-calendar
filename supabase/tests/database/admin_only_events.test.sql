-- Checks that events marked "Admins only" are hidden from everyone else
-- (see the admin_only_events migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated');
update public.member_secrets set ical_token = 'amy-test-token' where member_id = '00000000-0000-0000-0000-0000000000e9';
update public.member_secrets set ical_token = 'kai-test-token' where member_id = '00000000-0000-0000-0000-0000000000f1';

-- One open ride and one admins only ride with everything attached. Kai replied
-- to the second one before it was made private.
delete from public.events;
delete from public.event_series;
insert into public.event_series (id, start_date, end_date, local_start_time) values
  ('00000000-0000-0000-0000-00000000c001', current_date, current_date + 30, '18:00'),
  ('00000000-0000-0000-0000-00000000c002', current_date, current_date + 30, '18:00');
insert into public.events (id, type, title, starts_at, audience, series_id) values
  ('00000000-0000-0000-0000-00000000e001', 'ride', 'Open ride', now() + interval '1 day', 'team', '00000000-0000-0000-0000-00000000c001'),
  ('00000000-0000-0000-0000-00000000e002', 'ride', 'Board ride', now() + interval '2 days', 'team', '00000000-0000-0000-0000-00000000c002');
update public.events set organizer_id = (select id from public.organizers where is_team);
insert into public.event_options (id, event_id, name) values
  ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000e001', 'Short'),
  ('00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-00000000e002', 'Short');
insert into public.event_links (event_id, kind, label, url) values
  ('00000000-0000-0000-0000-00000000e001', 'other', 'Open', 'https://example.com/open'),
  ('00000000-0000-0000-0000-00000000e002', 'other', 'Board', 'https://example.com/board');
insert into public.pace_groups (id, event_id, option_id, name) values
  ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000a001', 'A'),
  ('00000000-0000-0000-0000-00000000b002', '00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-00000000a002', 'A');
insert into public.rsvps (event_id, member_id, response, pace_group_id) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000f1', 'going', '00000000-0000-0000-0000-00000000b001'),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000f1', 'going', '00000000-0000-0000-0000-00000000b002');
update public.events set audience = 'admins' where id = '00000000-0000-0000-0000-00000000e002';

-- Kai, an everyday member
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select is((select string_agg(title, ',') from public.events), 'Open ride', 'members see only the open event');
select is((select count(*)::int from public.event_options), 1, 'and only its distances');
select is((select string_agg(label, ',') from public.event_links), 'Open', 'and only its links');
select is((select count(*)::int from public.pace_groups), 1, 'and only its pace groups');
select is((select count(*)::int from public.rsvps), 1, 'and only its replies, even their own');
select is((select count(*)::int from public.event_series), 1, 'and only its repeat pattern');
select throws_ok(
  $$update public.rsvps set event_id = '00000000-0000-0000-0000-00000000e002', option_id = null, pace_group_id = null$$,
  '42501', null, 'members cannot move a reply onto an admins only event');
update public.rsvps set response = 'maybe' where event_id = '00000000-0000-0000-0000-00000000e002';
delete from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e002';
update public.events set audience = 'team' where id = '00000000-0000-0000-0000-00000000e002';
delete from public.events where id = '00000000-0000-0000-0000-00000000e002';

-- Amy, an admin
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select is((select audience from public.events where title = 'Board ride'), 'admins', 'members cannot open up or delete one');
select is((select response from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e002'), 'going', 'or touch its replies');
select is((select count(*)::int from public.events), 2, 'admins see both events');
select is((select count(*)::int from public.event_links), 2, 'and their links');
select is((select count(*)::int from public.event_series), 2, 'and their repeat patterns');
select lives_ok(
  $$insert into public.rsvps (event_id, member_id, response) values ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000e9', 'going')$$,
  'admins can reply');
select throws_ok(
  $$update public.pace_groups set lead_id = '00000000-0000-0000-0000-0000000000f1' where id = '00000000-0000-0000-0000-00000000b002'$$,
  'P0001', 'Leads and sweeps on an admins only event must be admins.', 'only admins can lead one');
select lives_ok(
  $$delete from public.pace_groups where id = '00000000-0000-0000-0000-00000000b002'$$,
  'an earlier reply from a member does not get in the way of edits');
select lives_ok(
  $$select public.admin_save_event('{"type":"off_bike","title":"Board meeting","start_date":"2027-03-02","audience":"admins"}')$$,
  'admins can save an admins only event');
select throws_ok(
  $$select public.admin_save_event('{"type":"race","title":"Secret race","start_date":"2027-03-02","audience":"admins"}')$$,
  '23514', null, 'races cannot be admins only');
select lives_ok(
  $$select public.admin_save_events('[{"type":"off_bike","title":"Board 1","start_date":"2027-03-02","audience":"admins"},{"type":"off_bike","title":"Board 2","start_date":"2027-04-02","audience":"admins"}]', '{"start_date":"2027-03-02","end_date":"2027-04-02"}')$$,
  'an admins only event can repeat');

-- Kai again: replying to one by its id
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select throws_ok(
  $$insert into public.rsvps (event_id, member_id, response) select '00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000f1', 'going'$$,
  'P0001', 'This event is for admins only.', 'members cannot reply to one');
select is((select count(*)::int from public.event_series), 1, 'the new repeat pattern is hidden too');

-- The calendar feeds
reset role;
select is((select count(*)::int from jsonb_array_elements(public.calendar_feed('kai-test-token', false)->'events')), 1,
  'a member''s calendar leaves admins only events out');
select is((select count(*)::int from jsonb_array_elements(public.calendar_feed('kai-test-token', true)->'events')), 1,
  'and so does their own-events calendar');
select is((select count(*)::int from jsonb_array_elements(public.calendar_feed('amy-test-token', false)->'events') x
  where x->>'title' = 'Board ride'), 1, 'an admin''s calendar has them');

-- An admin who stops being one
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
update public.members set role = 'member' where id = '00000000-0000-0000-0000-0000000000e9';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select is((select string_agg(title, ',') from public.events), 'Open ride', 'someone who is no longer an admin loses sight of them');

select * from finish();
rollback;
