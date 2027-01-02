-- Track runs that are workouts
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
  'start_date', '2027-03-02', 'vibe', 'spicy', 'run_type', 'track', 'run_workout', true)) as id;
create function pg_temp.save(form jsonb) returns uuid language sql as
$$ select public.admin_save_event(jsonb_build_object('id', (select id from run), 'type', 'run', 'title', 'Test Run', 'start_date', '2027-03-02', 'vibe', 'spicy') || form) $$;
create function pg_temp.now() returns boolean language sql as $$ select run_workout from public.events where id = (select id from run) $$;

select is(pg_temp.now(), true, 'A new track run can be a workout');
select is((select run_type from public.events where id = (select id from run)), 'track', 'and still says it is on a track');
select pg_temp.save('{}');
select is(pg_temp.now(), true, 'It stays when the form does not mention it');
select pg_temp.save('{"run_workout":false}');
select is(pg_temp.now(), false, 'It can be taken off');
select pg_temp.save('{"run_workout":true}');
select pg_temp.save('{"vibe":"social"}');
select is(pg_temp.now(), false, 'A run that becomes social loses it');
select pg_temp.save('{"run_workout":true}');
select pg_temp.save('{"run_type":"road"}');
select is(pg_temp.now(), false, 'and so does one that moves off the track');
select pg_temp.save('{"run_type":"track","run_workout":true}');
select pg_temp.save('{"type":"ride"}');
select is(pg_temp.now(), false, 'and so does one that becomes a ride');
create temp table other as select public.admin_save_event('{"type":"off_bike","title":"Test","start_date":"2027-03-02","run_workout":true}') as id;
select is((select run_workout from public.events where id = (select id from other)), false, 'Nothing else ever has one');

reset role;
select throws_ok($$ update public.events set run_workout = true where id = (select id from run) $$, '23514', null, 'The database refuses it on a ride');

select * from finish();
rollback;
