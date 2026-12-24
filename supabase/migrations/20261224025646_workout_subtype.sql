-- "Workout" for road and gravel rides and clinics, first in the list. Races
-- don't offer it.
insert into public.disciplines (parent_id, name, sort, for_rides, for_races, for_community)
select d.id, 'Workout', 0, true, false, true
from public.disciplines d
where d.parent_id is null and d.name in ('Road', 'Gravel')
  and not exists (select 1 from public.disciplines s where s.parent_id = d.id and lower(s.name) = 'workout');
