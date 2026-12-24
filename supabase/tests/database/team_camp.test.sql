-- Checks team camps: their schedule, and which days people are there
-- (see the team_camp migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated');

-- Amy, an admin, adds a camp and its schedule
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select lives_ok(
  $$select public.admin_save_event('{"type":"camp","title":"Test Camp","start_date":"2027-03-05","end_date":"2027-03-07","audience":"team"}')$$,
  'an admin adds a camp');
select set_config('test.camp', (select id::text from public.events where title = 'Test Camp'), true);
select lives_ok(
  $$select public.admin_save_event(jsonb_build_object('type','ride','title','Camp Ride','start_date','2027-03-06','camp_id',current_setting('test.camp')))$$,
  'and a ride on its schedule');
select is((select camp_id::text from public.events where title = 'Camp Ride'), current_setting('test.camp'), 'the ride belongs to the camp');
select lives_ok(
  $$select public.admin_save_event((select jsonb_build_object('id',id,'type','ride','title','Camp Ride','start_date','2027-03-06') from public.events where title = 'Camp Ride'))$$,
  'saving without mentioning the camp works');
select is((select camp_id::text from public.events where title = 'Camp Ride'), current_setting('test.camp'), 'and keeps it on the schedule');
select throws_ok(
  $$select public.admin_save_event(jsonb_build_object('type','ride','title','Lost','start_date','2027-03-06','camp_id',(select id from public.events where title = 'Camp Ride')))$$,
  'P0001', 'That team camp no longer exists.', 'an event can only join a camp');
select throws_ok(
  $$select public.admin_save_event(jsonb_build_object('type','camp','title','Inner','start_date','2027-03-06','camp_id',current_setting('test.camp')))$$,
  '23514', null, 'a camp cannot be inside a camp');
select throws_ok(
  $$select public.admin_save_event(jsonb_build_object('id',current_setting('test.camp'),'type','off_bike','title','Test Camp','start_date','2027-03-05'))$$,
  'P0001', 'This camp has events on its schedule, so it has to stay a team camp.', 'a camp with a schedule stays a camp');

-- Kai, an everyday member
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select throws_ok(
  $$select public.admin_save_event('{"type":"camp","title":"Kai Camp","start_date":"2027-03-05"}')$$,
  'P0001', null, 'members cannot add camps');
select lives_ok(
  $$insert into public.rsvps (event_id, member_id, response, camp_days) values (current_setting('test.camp')::uuid, '00000000-0000-0000-0000-0000000000f1', 'going', '{2027-03-07,2027-03-06,2027-03-06}')$$,
  'a member picks their days');
select is((select camp_days from public.rsvps where event_id = current_setting('test.camp')::uuid), '{2027-03-06,2027-03-07}'::date[], 'saved in order, once each');
select throws_ok(
  $$update public.rsvps set camp_days = '{2027-03-08}' where event_id = current_setting('test.camp')::uuid$$,
  'P0001', 'Pick days when the camp is on.', 'days outside the camp are refused');
update public.rsvps set camp_days = '{2027-03-05,2027-03-06,2027-03-07}' where event_id = current_setting('test.camp')::uuid;
select is((select camp_days from public.rsvps where event_id = current_setting('test.camp')::uuid), null, 'every day is saved as the whole camp');
update public.rsvps set response = 'not_going', camp_days = '{2027-03-05}' where event_id = current_setting('test.camp')::uuid;
select is((select camp_days from public.rsvps where event_id = current_setting('test.camp')::uuid), null, 'not going has no days');
insert into public.rsvps (event_id, member_id, response, camp_days)
  select id, '00000000-0000-0000-0000-0000000000f1', 'going', '{2027-03-06}' from public.events where title = 'Camp Ride';
select is((select r.camp_days from public.rsvps r join public.events e on e.id = r.event_id where e.title = 'Camp Ride'), null, 'other events have no camp days');

-- Deleting the camp
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
delete from public.events where id = current_setting('test.camp')::uuid;
select is((select count(*)::int from public.events where title = 'Camp Ride'), 1, 'its events stay when a camp is deleted');
select is((select camp_id from public.events where title = 'Camp Ride'), null, 'as events of their own');
select is((select count(*)::int from public.rsvps r join public.events e on e.id = r.event_id where e.title = 'Camp Ride'), 1, 'with their replies');

select * from finish();
rollback;
