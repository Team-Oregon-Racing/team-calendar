-- Race formats are for races and clinics, not group rides
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(2);

select results_eq(
  $$ select p.name || ': ' || s.name from public.disciplines s join public.disciplines p on p.id = s.parent_id
     where s.for_rides order by 1 $$,
  $$ values ('Bikepacking: Multi-day'), ('Bikepacking: Overnight'), ('Gravel: Gran fondo'), ('Gravel: Workout'),
            ('Mountain: Downhill'), ('Mountain: Enduro'), ('Mountain: XC'),
            ('Road: Gran fondo'), ('Road: Hill climb'), ('Road: Workout') $$,
  'Rides offer only the subtypes that suit a ride');

select is(
  (select count(*)::int from public.disciplines s where s.parent_id is not null and not s.for_rides
     and s.for_races and s.for_community),
  14, 'The 14 race formats stay for races and clinics');

select * from finish();
rollback;
