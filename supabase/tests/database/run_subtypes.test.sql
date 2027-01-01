-- Road, trail and track runs
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

create temp table run as select public.admin_save_event(jsonb_build_object('type', 'run', 'title', 'Test Run',
  'start_date', '2027-03-02', 'vibe', 'social', 'run_type', 'trail')) as id;
create function pg_temp.save(form jsonb) returns uuid language sql as
$$ select public.admin_save_event(jsonb_build_object('id', (select id from run), 'type', 'run', 'title', 'Test Run', 'start_date', '2027-03-02') || form) $$;
create function pg_temp.now() returns text language sql as $$ select run_type from public.events where id = (select id from run) $$;

select is(pg_temp.now(), 'trail', 'A new run can be a trail run');
select pg_temp.save('{"run_type":"road"}');
select is(pg_temp.now(), 'road', 'It can change to a road run');
select pg_temp.save('{}');
select is(pg_temp.now(), 'road', 'It stays when the form does not mention it');
select pg_temp.save('{"run_type":""}');
select is(pg_temp.now(), null, 'It can be taken off');
select throws_ok($$ select pg_temp.save('{"run_type":"treadmill"}') $$, '23514', null, 'Only the ones we know are allowed');
select pg_temp.save('{"run_type":"track"}');
select is(pg_temp.now(), 'track', 'Or a track run');
select pg_temp.save('{"run_type":"trail"}');
select pg_temp.save('{"type":"ride","vibe":"social","run_type":"trail"}');
select is(pg_temp.now(), null, 'A run that becomes a ride loses it');
select is(
  (select run_type from public.events where id = public.admin_save_event('{"type":"ride","title":"Test Ride","start_date":"2027-03-02","run_type":"trail"}')),
  null, 'A new ride never has one');

reset role;
select throws_ok($$ update public.events set run_type = 'trail' where id = (select id from run) $$, '23514', null, 'The database refuses a trail ride');

select * from finish();
rollback;
