-- Checks times to be decided and the shorter ride type list
-- (see the times_tbd_and_kinds migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated');
create temporary table saved (id uuid);
grant all on saved to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

insert into saved select public.admin_save_event('{"type":"ride","title":"Later","start_date":"2027-03-02","times_tbd":true}');
select is((select times_tbd from public.events where id = (select id from saved)), true, 'Times can be left to be decided');

select public.admin_save_event(jsonb_build_object('id', (select id from saved), 'type', 'ride', 'title', 'Later',
  'start_date', '2027-03-02', 'start_time', '18:00', 'rollout_time', '18:00'));
select is((select times_tbd from public.events where id = (select id from saved)), false, 'and set later');
select is((select to_char(starts_at at time zone 'America/Los_Angeles', 'HH24:MI') || ' ' || rollout_time from public.events where id = (select id from saved)),
  '18:00 18:00:00', 'A ride can have only a roll-out time');

select throws_ok($$ select public.admin_save_event('{"type":"ride","title":"X","start_date":"2027-03-02","ride_type":"drop"}') $$,
  '23514', null, 'Drop is no longer a ride type');

reset role;
select is((select (public.calendar_feed((select ical_token from public.member_secrets where member_id = '00000000-0000-0000-0000-0000000000e9'), false)
  ->'events'->0) ? 'times_tbd'), true, 'Calendars are told when times are to be decided');

select * from finish();
rollback;
