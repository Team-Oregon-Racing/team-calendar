-- Cafe stops: their own setting, with a place or still to be decided
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

create temp table ride as select public.admin_save_event('{"type":"ride","title":"Test Cafe","start_date":"2027-03-02",
  "ride_type":"no_drop","cafe_stop":true,"cafe_name":" The roastery ","cafe_address":"SE Division St"}') as id;
create function pg_temp.now() returns text language sql as
$$ select concat_ws('/', coalesce(ride_type, '-'), cafe_stop, coalesce(cafe_name, '-'), coalesce(cafe_address, '-'))
   from public.events where id = (select id from ride) $$;
create function pg_temp.save(extra jsonb) returns uuid language sql as
$$ select public.admin_save_event(jsonb_build_object('id', (select id from ride), 'type', 'ride', 'title', 'Test Cafe',
  'start_date', '2027-03-02') || extra) $$;

select is(pg_temp.now(), 'no_drop/t/The roastery/SE Division St', 'A no-drop ride can have a cafe stop');
select pg_temp.save('{"ride_type":"spirited"}');
select is(pg_temp.now(), 'spirited/t/The roastery/SE Division St', 'So can a spirited one, and it stays when not mentioned');
select pg_temp.save('{"cafe_stop":true,"cafe_name":"The bakery","cafe_address":""}');
select is(pg_temp.now(), '-/t/The bakery/-', 'The address is optional, and so is the ride type');
select pg_temp.save('{"cafe_stop":true,"cafe_name":"","cafe_address":""}');
select is(pg_temp.now(), '-/t/-/-', 'The place can still be decided');
select pg_temp.save('{"cafe_stop":false,"cafe_name":"The bakery"}');
select is(pg_temp.now(), '-/f/-/-', 'Turning it off clears the place');
select pg_temp.save('{"ride_type":"cafe"}');
select is(pg_temp.now(), '-/t/-/-', 'The old cafe kind of ride becomes a cafe stop');
select pg_temp.save('{"type":"off_bike"}');
select is(pg_temp.now(), '-/f/-/-', 'It goes when the event is no longer a ride');
select lives_ok($$ select public.admin_save_event('{"type":"ride","title":"Plain","start_date":"2027-03-02","cafe_name":"The bakery"}') $$,
  'A ride without a cafe stop can be saved');

reset role;
select throws_ok($$ update public.events set cafe_stop = true where id = (select id from ride) $$,
  '23514', null, 'Only rides have a cafe stop');
select throws_ok($$ update public.events set cafe_name = 'The bakery' where id = (select id from ride) $$,
  '23514', null, 'A place needs a cafe stop');
select throws_ok($$ update public.events set type = 'ride', cafe_stop = true, cafe_address = 'SE 1st Ave' where id = (select id from ride) $$,
  '23514', null, 'An address needs a name');
select throws_ok($$ update public.events set type = 'ride', ride_type = 'cafe' where id = (select id from ride) $$,
  '23514', null, 'Cafe is no longer a kind of ride');

select * from finish();
rollback;
