-- Race formats aren't offered for group rides. Races and skills clinics keep them.
update public.disciplines s set for_rides = false
from public.disciplines p
where p.id = s.parent_id and (p.name, s.name) in (
  ('Road', 'Road race'), ('Road', 'Criterium'), ('Road', 'Time trial'), ('Road', 'Stage race'), ('Road', 'Circuit race'),
  ('Gravel', 'Gravel race'),
  ('Mountain', 'Short track'), ('Mountain', 'Super D'),
  ('Track', 'Sprint'), ('Track', 'Keirin'), ('Track', 'Points race'),
  ('Track', 'Scratch'), ('Track', 'Pursuit'), ('Track', 'Omnium')
);
