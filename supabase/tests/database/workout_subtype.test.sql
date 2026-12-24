-- The Workout subtype
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(1);

select results_eq(
  $$ select p.name from public.disciplines d join public.disciplines p on p.id = d.parent_id
     where d.name = 'Workout' and d.for_rides and not d.for_races order by p.sort $$,
  $$ values ('Road'), ('Gravel') $$, 'Workout is offered for road and gravel rides, not races');

select * from finish();
rollback;
