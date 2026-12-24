-- "Social ride", a setting on any group ride
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(6);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated');

select is_empty($$ select 1 from public.disciplines where lower(name) = 'social ride' $$, 'Social ride is no longer a subtype');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

create temp table ride as select public.admin_save_event(jsonb_build_object('type', 'ride', 'title', 'Test Trails',
  'start_date', '2027-03-02', 'social', true)) as id;
create function pg_temp.save(form jsonb) returns uuid language sql as
$$ select public.admin_save_event(jsonb_build_object('id', (select id from ride), 'title', 'Test Trails', 'start_date', '2027-03-02') || form) $$;
create function pg_temp.social() returns boolean language sql as
$$ select social from public.events where id = (select id from ride) $$;

select ok(pg_temp.social(), 'A ride can be social');
select pg_temp.save('{"type":"ride","social":false}');
select ok(not pg_temp.social(), 'It can be switched off');
select pg_temp.save('{"type":"ride"}');
select ok(not pg_temp.social(), 'It is off unless it says so');
select pg_temp.save('{"type":"race","social":true}');
select ok(not pg_temp.social(), 'Races are never social');

reset role;
select throws_ok($$ update public.events set social = true where id = (select id from ride) $$,
  '23514', null, 'The database refuses a social race');

select * from finish();
rollback;
