-- Social rides, and a second subtype on mountain rides
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(8);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated');

select results_eq(
  $$ select p.name from public.disciplines d join public.disciplines p on p.id = d.parent_id
     where d.name = 'Social ride' and d.for_rides and not d.for_races order by p.sort $$,
  $$ values ('Road'), ('Gravel'), ('Mountain'), ('E-bike') $$, 'Social ride is offered for rides, not races');
select results_eq($$ select name from public.disciplines where two_subtypes $$, $$ values ('Mountain') $$,
  'Only mountain has two subtypes');

create function pg_temp.sub(n text) returns text language sql as
$$ select d.id::text from public.disciplines d join public.disciplines p on p.id = d.parent_id
   where p.name = 'Mountain' and d.name = n $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

create temp table ride as select public.admin_save_event(jsonb_build_object('type', 'ride', 'title', 'Test Trails',
  'start_date', '2027-03-02', 'subdiscipline_id', pg_temp.sub('XC'), 'second_subdiscipline_id', pg_temp.sub('Social ride'))) as id;
create function pg_temp.now() returns text language sql as
$$ select concat_ws('/', coalesce(a.name, '-'), coalesce(b.name, '-')) from public.events e
   left join public.disciplines a on a.id = e.subdiscipline_id left join public.disciplines b on b.id = e.second_subdiscipline_id
   where e.id = (select id from ride) $$;
create function pg_temp.save(type text, one text, two text) returns uuid language sql as
$$ select public.admin_save_event(jsonb_build_object('id', (select id from ride), 'type', type, 'title', 'Test Trails',
  'start_date', '2027-03-02', 'subdiscipline_id', coalesce(pg_temp.sub(one), ''), 'second_subdiscipline_id', coalesce(pg_temp.sub(two), ''))) $$;

select is(pg_temp.now(), 'XC/Social ride', 'A ride can be XC and social');
select pg_temp.save('ride', 'Enduro', 'Enduro');
select is(pg_temp.now(), 'Enduro/-', 'The same one twice counts once');
select pg_temp.save('ride', 'Enduro', 'Social ride');
select is(pg_temp.now(), 'Enduro/Social ride', 'It can be changed');
select pg_temp.save('ride', '', 'Social ride');
select is(pg_temp.now(), '-/-', 'There is no second without a first');
select pg_temp.save('race', 'XC', 'Enduro');
select is(pg_temp.now(), 'XC/-', 'Races have one');

reset role;
select throws_ok($$ update public.events set second_subdiscipline_id = pg_temp.sub('Enduro')::uuid where id = (select id from ride) $$,
  '23514', null, 'The database refuses a second one on a race');

select * from finish();
rollback;
