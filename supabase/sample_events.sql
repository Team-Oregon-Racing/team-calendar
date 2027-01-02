-- Sample events, replies and suggestions, for the made-up people in seed.sql.
-- Every person, race and link here is made up.
--
-- Loaded automatically by `npx supabase db reset`. It can also be run on its
-- own, to get fresh dates (see docs/staging.md): it first removes the sample
-- events it made before, with their replies, and leaves every other event alone.
-- Dates are relative to today, so there are always upcoming and past events.

-- Sample rows are recognised by how their ids start.
delete from public.event_suggestions where id::text like '50000000-0000-0000-0000-%';
delete from public.events where id::text like 'e0000000-0000-0000-0000-%';
delete from public.event_series where id::text like 'd0000000-0000-0000-0000-%';

-- Helper: a date at a local Oregon time, N days from today.
create or replace function pg_temp.at(days int, local_time text)
returns timestamptz
language sql
as $$
  select ((current_date + days)::text || ' ' || local_time)::timestamp
         at time zone 'America/Los_Angeles';
$$;

-- Days from today to the next given weekday (0 = Sunday), 1 to 7, so a
-- "Saturday" ride really is on a Saturday.
create or replace function pg_temp.next(dow int) returns int language sql as
$$ select (dow - extract(dow from current_date)::int + 6) % 7 + 1 $$;

create or replace function pg_temp.org(n text) returns uuid language sql as
$$ select id from public.organizers where name = n $$;

create or replace function pg_temp.disc(parent text, sub text default null) returns uuid language sql as
$$ select d.id from public.disciplines d
   left join public.disciplines p on p.id = d.parent_id
   where (sub is null and d.parent_id is null and d.name = parent)
      or (sub is not null and p.name = parent and d.name = sub) $$;

-- Race names are made up on purpose, so they never clash with the real races
-- imported from OBRA. Shops are also organizers, so a shop as a meeting place
-- says which one it is, such as "Cyclepath on NW Thurman".
insert into public.events (
  id, type, title, description, starts_at, ends_at, location_name, address,
  organizer_id, discipline_id, subdiscipline_id, vibe, registration_url,
  wtfnb_only, created_by
) values
  -- Upcoming group rides
  ('e0000000-0000-0000-0000-000000000001', 'ride', '🚀 Rocket Ride',
   'Fast-paced Thursday night loop out to Sauvie Island. Lights required after October.',
   pg_temp.at(pg_temp.next(4), '18:00'), pg_temp.at(pg_temp.next(4), '20:00'), 'Cyclepath on NE MLK', '2436 NE Martin Luther King Jr Blvd, Portland',
   pg_temp.org('Team Oregon'), pg_temp.disc('Road'), null, 'spicy', null, false,
   'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', 'ride', 'Saturday Coffee Ride',
   'Easy social pace with a café stop. Everyone welcome.',
   pg_temp.at(pg_temp.next(6), '09:00'), pg_temp.at(pg_temp.next(6), '12:00'), 'River City Bicycles on SE MLK', '706 SE Martin Luther King Jr Blvd, Portland',
   pg_temp.org('River City Bicycles'), pg_temp.disc('Road'), null, 'social', null, false,
   'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000003', 'ride', 'WTFNB+ Gravel Explorer',
   'No-drop gravel ride for WTFNB+ riders.',
   pg_temp.at(pg_temp.next(0) + 7, '09:30'), pg_temp.at(pg_temp.next(0) + 7, '13:00'), 'Forest Park, Leif Erikson trailhead', 'NW Thurman St, Portland',
   pg_temp.org('Team Oregon'), pg_temp.disc('Gravel'), null, 'social', null, true,
   'a0000000-0000-0000-0000-000000000001'),
  -- Upcoming races
  ('e0000000-0000-0000-0000-000000000004', 'race', 'Foxglove Omnium',
   'Two days: road race Saturday, criterium Sunday.',
   pg_temp.at(pg_temp.next(6) + 14, '08:00'), pg_temp.at(pg_temp.next(6) + 15, '16:00'), 'Foxglove Fairgrounds', 'Foxglove, OR',
   pg_temp.org('Team Oregon'), pg_temp.disc('Road'), pg_temp.disc('Road', 'Stage race'), null,
   'https://example.com/register/foxglove-omnium', false, 'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000005', 'race', 'Mossy Log XC',
   'Cross-country race on forest singletrack.',
   pg_temp.at(pg_temp.next(0) + 28, '09:00'), pg_temp.at(pg_temp.next(0) + 28, '15:00'), 'Mossy Log Trailhead', 'Foxglove, OR',
   pg_temp.org('Unknown'), pg_temp.disc('Mountain'), pg_temp.disc('Mountain', 'XC'), null,
   'https://example.com/register/mossy-log-xc', false, 'a0000000-0000-0000-0000-000000000001'),
  -- Community and off-bike
  ('e0000000-0000-0000-0000-000000000006', 'community', 'Cornering Skills Clinic',
   'Practice cornering and bike handling in a parking lot. Bring your road bike.',
   pg_temp.at(pg_temp.next(6) + 7, '10:00'), pg_temp.at(pg_temp.next(6) + 7, '12:00'), 'PIR parking lot', 'N Victory Blvd, Portland',
   pg_temp.org('Team Oregon'), pg_temp.disc('Road'), null, null, null, false,
   'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000007', 'off_bike', 'Winter Social',
   'Food, drinks and season planning.',
   pg_temp.at(pg_temp.next(5) + 7, '18:30'), pg_temp.at(pg_temp.next(5) + 7, '21:00'), 'Upstairs at the brewery', 'SE Division St, Portland',
   pg_temp.org('Team Oregon'), null, null, null, null, false,
   'a0000000-0000-0000-0000-000000000001'),
  -- Past events (for My events history and reports)
  ('e0000000-0000-0000-0000-000000000008', 'ride', 'Saturday Coffee Ride',
   'Easy social pace with a café stop.',
   pg_temp.at(pg_temp.next(6) - 14, '09:00'), pg_temp.at(pg_temp.next(6) - 14, '12:00'), 'River City Bicycles on SE MLK', '706 SE Martin Luther King Jr Blvd, Portland',
   pg_temp.org('River City Bicycles'), pg_temp.disc('Road'), null, 'social', null, false,
   'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000009', 'race', 'Pumpkin Patch CX #1',
   'Season opener.',
   pg_temp.at(pg_temp.next(0) - 14, '09:00'), pg_temp.at(pg_temp.next(0) - 14, '16:00'), 'Pumpkin Patch Farm', 'Foxglove, OR',
   pg_temp.org('Unknown'), pg_temp.disc('Cyclocross (CX)'), null, null,
   'https://example.com/register/pumpkin-patch-cx', false, 'a0000000-0000-0000-0000-000000000001');

update public.events set community_type = 'skills_clinic'
where id = 'e0000000-0000-0000-0000-000000000006';

-- A virtual event
insert into public.events (id, type, title, description, starts_at, ends_at, location_type,
  virtual_platform, join_url, organizer_id, discipline_id, created_by)
values ('e0000000-0000-0000-0000-000000000010', 'ride', 'Zwift Team Ride',
  'Indoor ride on Zwift, about 1 hour.', pg_temp.at(pg_temp.next(4), '18:30'), pg_temp.at(pg_temp.next(4), '19:30'), 'virtual',
  'Zwift', 'https://example.com/zwift-team-ride', pg_temp.org('Team Oregon'), pg_temp.disc('Road'),
  'a0000000-0000-0000-0000-000000000001');

-- Who events are open to, and a ride that meets, rides and ends in different places
update public.events set audience = 'team' where type in ('ride', 'off_bike');
update public.events set audience = 'community'
where id in ('e0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000006',
             'e0000000-0000-0000-0000-000000000008');
update public.events set
  ride_area = 'Leif Erikson Drive, Forest Park', rollout_time = '10:00',
  location_name = 'Cyclepath on NW Thurman', address = '2714 NW Thurman St, Portland',
  end_name = 'The food carts', end_address = 'NW 23rd Ave, Portland'
where id = 'e0000000-0000-0000-0000-000000000003';

-- A recurring event: a weekly ride with six dates, each with its own pace group
insert into public.event_series (id, rrule, start_date, end_date, local_start_time, created_by)
values ('d0000000-0000-0000-0000-000000000001', 'FREQ=WEEKLY;BYDAY=TU',
  current_date + pg_temp.next(2), current_date + pg_temp.next(2) + 35, '17:45', 'a0000000-0000-0000-0000-000000000001');

insert into public.events (id, type, title, description, starts_at, ends_at, location_name, address, rollout_time,
  organizer_id, discipline_id, vibe, audience, series_id, created_by)
select ('e0000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'ride', 'Tuesday No-Drop',
  'Easy weeknight loop. Bring lights.', pg_temp.at(pg_temp.next(2) + 7 * n, '17:45'), pg_temp.at(pg_temp.next(2) + 7 * n, '19:30'),
  'The fountain', 'SW Naito Pkwy, Portland', '18:00', pg_temp.org('Team Oregon'), pg_temp.disc('Road'), 'social', 'team',
  'd0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'
from generate_series(0, 5) n;

insert into public.pace_groups (event_id, name, speed_min_kph, speed_max_kph, lead_id, sort)
select id, 'Everyone', 22.5, 25.7,
  case when id = 'e0000000-0000-0000-0000-000000000100' then 'a0000000-0000-0000-0000-000000000002'::uuid end, 1
from public.events where series_id = 'd0000000-0000-0000-0000-000000000001';

-- Distances, categories, pace groups and links
insert into public.event_options (id, event_id, name, distance_km, womens_specific, event_day, sort) values
  ('f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', '40 mi', 64.4, false, null, 1),
  ('f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', '25 mi', 40.2, false, null, 1),
  ('f0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000002', '45 mi', 72.4, false, null, 2),
  ('f0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000004', 'Road race, Cat 4/5', null, false, current_date + pg_temp.next(6) + 14, 1),
  ('f0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000004', 'Road race, Women 3/4/5', null, true, current_date + pg_temp.next(6) + 14, 2),
  ('f0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000004', 'Criterium, Cat 4/5', null, false, current_date + pg_temp.next(6) + 15, 3),
  ('f0000000-0000-0000-0000-000000000007', 'e0000000-0000-0000-0000-000000000005', 'Cat 2', null, false, null, 1),
  ('f0000000-0000-0000-0000-000000000008', 'e0000000-0000-0000-0000-000000000005', 'Cat 3', null, false, null, 2),
  ('f0000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000009', 'Cat C', null, false, null, 1);

update public.event_options set discipline_id = pg_temp.disc('Road', 'Road race')
where id in ('f0000000-0000-0000-0000-000000000004', 'f0000000-0000-0000-0000-000000000005');
update public.event_options set discipline_id = pg_temp.disc('Road', 'Criterium')
where id = 'f0000000-0000-0000-0000-000000000006';

insert into public.pace_groups (id, event_id, option_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, sort) values
  ('b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
   'A group', 35.4, 40.2, 'Race pace, pace-lines.', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 1),
  ('b0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
   'B group', 29.0, 33.8, 'Steady and social.', null, null, 2),
  ('b0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003',
   'Café 45', 24.1, 27.4, 'Chatty pace.', null, null, 1),
  ('b0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000003', null,
   'Explorers', 16.1, 20.9, 'Everyone together, regroups at every turn.', 'a0000000-0000-0000-0000-000000000006', null, 1);

insert into public.event_links (event_id, option_id, kind, label, url, sort) values
  ('e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'ridewithgps', '40 mile route', 'https://example.com/routes/rocket-40', 1),
  ('e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000002', 'strava', '25 mile route', 'https://example.com/routes/coffee-25', 1),
  ('e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', 'strava', '45 mile route', 'https://example.com/routes/coffee-45', 2),
  ('e0000000-0000-0000-0000-000000000004', null, 'other', 'Race flyer', 'https://example.com/foxglove-omnium-flyer', 1);

-- ---------------------------------------------------------------------------
-- RSVPs (leads and sweeps were RSVP'd automatically above)
-- ---------------------------------------------------------------------------

insert into public.rsvps (event_id, member_id, response, option_id, pace_group_id) values
  -- Another club's ride, so it has no lead or sweep of ours
  ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 'going', 'f0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000003'),
  ('e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', 'going', null, 'b0000000-0000-0000-0000-000000000002'),
  ('e0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'maybe', null, null),
  ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 'going', 'f0000000-0000-0000-0000-000000000002', null),
  ('e0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'going', null, 'b0000000-0000-0000-0000-000000000004'),
  ('e0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000005', 'going', null, null),
  ('e0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000002', 'going', null, null);

insert into public.rsvps (id, event_id, member_id, response, racing, volunteering, spectating, volunteer_note) values
  ('c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000004', 'registered', true, false, false, null),
  ('c0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000006', 'considering', true, true, false, 'Happy to help at registration Sunday'),
  ('c0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000005', 'going', false, false, true, null),
  ('c0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000004', 'registered', true, false, false, null);

insert into public.rsvp_categories (rsvp_id, option_id) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000004'),
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000006'),
  ('c0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000005'),
  ('c0000000-0000-0000-0000-000000000004', 'f0000000-0000-0000-0000-000000000009');

insert into public.rsvps (event_id, member_id, response) values
  ('e0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000005', 'going'),
  ('e0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000001', 'going'),
  ('e0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000004', 'maybe'),
  ('e0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', 'not_going');

-- Something only admins can see
insert into public.events (id, type, title, description, starts_at, ends_at, location_name, organizer_id, audience, created_by) values
  ('e0000000-0000-0000-0000-000000000011', 'off_bike', 'Board Meeting', 'Budget and season planning.',
   pg_temp.at(pg_temp.next(3) + 7, '18:00'), pg_temp.at(pg_temp.next(3) + 7, '19:30'), 'The library meeting room',
   pg_temp.org('Team Oregon'), 'admins', 'a0000000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------
-- One of everything else an event can be
-- ---------------------------------------------------------------------------

insert into public.events (id, type, title, description, starts_at, ends_at, times_tbd, location_type,
  location_name, address, ride_area, rollout_time, end_name, end_address, virtual_platform, join_url,
  organizer_id, discipline_id, subdiscipline_id, vibe, community_type, audience, created_by)
select x.id::uuid, x.type, x.title, x.description, x.starts_at, x.ends_at, x.tbd, x.place_type,
  x.place, x.address, x.area, x.rollout::time, x.end_name, x.end_address, x.platform, x.join_url,
  pg_temp.org(x.org), x.disc, x.sub, x.vibe, x.clinic, x.audience, 'a0000000-0000-0000-0000-000000000001'
from (values
  -- Canceled further down, once people have replied
  ('e0000000-0000-0000-0000-000000000012', 'ride', 'Thursday Hill Repeats', 'Six times up the hill, then home.',
   pg_temp.at(pg_temp.next(4) + 7, '18:00'), pg_temp.at(pg_temp.next(4) + 7, '19:30'), false, 'in_person',
   'The park gate', 'SW Park Pl, Portland', null, null, null, null, null, null,
   'Team Oregon', pg_temp.disc('Road'), pg_temp.disc('Road', 'Hill climb'), 'spicy', null, 'team'),
  -- Suggested by a member; meets and ends in different places
  ('e0000000-0000-0000-0000-000000000013', 'ride', 'E-bike Social Ride', 'Relaxed ride along the river. Any e-bike is welcome.',
   pg_temp.at(pg_temp.next(0), '11:00'), pg_temp.at(pg_temp.next(0), '13:00'), false, 'in_person',
   'The fountain', 'SW Naito Pkwy, Portland', 'Eastbank Esplanade', '11:15', 'The bakery', 'SE Division St, Portland', null, null,
   'Team Oregon', pg_temp.disc('E-bike'), null, 'social', null, 'community'),
  -- Over two days
  ('e0000000-0000-0000-0000-000000000014', 'ride', 'Bikepacking Overnighter', 'One night out. Route and start time still being worked out.',
   pg_temp.at(pg_temp.next(6) + 42, '00:00'), pg_temp.at(pg_temp.next(6) + 43, '23:59'), true, 'in_person',
   null, null, 'Tillamook State Forest', null, null, null, null, null,
   'Team Oregon', pg_temp.disc('Bikepacking'), pg_temp.disc('Bikepacking', 'Overnight'), 'social', null, 'team'),
  -- All day
  ('e0000000-0000-0000-0000-000000000015', 'off_bike', 'Trail Work Day', 'Come for an hour or stay all day. Tools and gloves provided.',
   pg_temp.at(pg_temp.next(6) + 21, '00:00'), null, false, 'in_person',
   'Mossy Log Trailhead', 'Foxglove, OR', null, null, null, null, null, null,
   'Team Oregon', null, null, null, null, 'community'),
  -- Only a roll-out time, and pace groups without distances
  ('e0000000-0000-0000-0000-000000000016', 'ride', 'Sunday Mountain Ride', 'Flowy singletrack. Knobby tires recommended.',
   pg_temp.at(pg_temp.next(0) + 14, '09:30'), pg_temp.at(pg_temp.next(0) + 14, '12:30'), false, 'in_person',
   'Mossy Log Trailhead', 'Foxglove, OR', null, '09:30', null, null, null, null,
   'Team Oregon', pg_temp.disc('Mountain'), null, 'social', null, 'team'),
  -- Virtual, on and off the bike
  ('e0000000-0000-0000-0000-000000000017', 'off_bike', 'Training Talk', 'How to plan your season, with time for questions.',
   pg_temp.at(pg_temp.next(1) + 7, '19:00'), pg_temp.at(pg_temp.next(1) + 7, '20:00'), false, 'virtual',
   null, null, null, null, null, null, 'Google Meet', 'https://example.com/training-talk',
   'Team Oregon', null, null, null, null, 'team'),
  ('e0000000-0000-0000-0000-000000000018', 'ride', 'Rouvy Climb Challenge', 'One long indoor climb at your own pace.',
   pg_temp.at(pg_temp.next(3), '18:30'), pg_temp.at(pg_temp.next(3), '19:45'), false, 'virtual',
   null, null, null, null, null, null, 'Rouvy', 'https://example.com/rouvy-climb',
   'Team Oregon', pg_temp.disc('Road'), null, 'spicy', null, 'team'),
  -- Time not decided
  ('e0000000-0000-0000-0000-000000000019', 'community', 'Track Intro Night', 'Learn to ride the velodrome. Loaner bikes available.',
   pg_temp.at(pg_temp.next(4) + 21, '00:00'), null, true, 'in_person',
   'The velodrome', 'N Interstate Ave, Portland', null, null, null, null, null, null,
   'Team Oregon', pg_temp.disc('Track'), null, null, 'skills_clinic', 'community')
) as x (id, type, title, description, starts_at, ends_at, tbd, place_type, place, address, area, rollout,
  end_name, end_address, platform, join_url, org, disc, sub, vibe, clinic, audience);

insert into public.pace_groups (id, event_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, sort) values
  ('b0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000016', 'Climbers', 12.9, 16.1, 'Few stops.',
   'a0000000-0000-0000-0000-000000000004', null, 1),
  ('b0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000016', 'Explorers', 8.0, 11.3, 'Regroups at every junction.',
   'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000006', 2);

insert into public.event_links (event_id, kind, label, url, sort) values
  ('e0000000-0000-0000-0000-000000000016', 'strava', 'Event page', 'https://example.com/events/sunday-mountain', 1),
  ('e0000000-0000-0000-0000-000000000013', 'ridewithgps', 'Event page', 'https://example.com/events/ebike-social', 1);

insert into public.rsvps (event_id, member_id, response, pace_group_id) values
  ('e0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000005', 'going', null),
  ('e0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000004', 'maybe', null),
  ('e0000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000001', 'going', null),
  ('e0000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000002', 'going', null),
  ('e0000000-0000-0000-0000-000000000012', 'a0000000-0000-0000-0000-000000000005', 'maybe', null),
  ('e0000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000002', 'going', null),
  ('e0000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000006', 'going', null),
  ('e0000000-0000-0000-0000-000000000016', 'a0000000-0000-0000-0000-000000000005', 'going', 'b0000000-0000-0000-0000-000000000006'),
  ('e0000000-0000-0000-0000-000000000016', 'a0000000-0000-0000-0000-000000000002', 'going', null);

-- Racing, but not registered yet
insert into public.rsvps (id, event_id, member_id, response, racing, volunteering, spectating, volunteer_note) values
  ('c0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', 'going', true, false, false, null),
  ('c0000000-0000-0000-0000-000000000006', 'e0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000003', 'going', false, true, false, 'Can marshal a corner');
insert into public.rsvp_categories (rsvp_id, option_id) values
  ('c0000000-0000-0000-0000-000000000005', 'f0000000-0000-0000-0000-000000000008');

-- Team camp: Friday to Sunday, with its own schedule. People come for different days.
insert into public.events (id, type, title, description, starts_at, ends_at, location_name, address, organizer_id, audience, created_by)
values ('e0000000-0000-0000-0000-000000000020', 'camp', 'Team Camp',
  'A long weekend of riding, food and good company. Come for all of it or just a day.',
  pg_temp.at(pg_temp.next(5) + 35, '00:00'), pg_temp.at(pg_temp.next(5) + 37, '23:59'), 'Foxglove Lodge', 'Foxglove, OR',
  pg_temp.org('Team Oregon'), 'team', 'a0000000-0000-0000-0000-000000000001');
-- Its card stands out
update public.events set featured = true where id = 'e0000000-0000-0000-0000-000000000020';

insert into public.events (id, type, title, description, starts_at, ends_at, location_name, address, rollout_time,
  organizer_id, discipline_id, vibe, community_type, audience, camp_id, created_by)
select x.id::uuid, x.type, x.title, x.description, x.starts_at, x.ends_at, 'Foxglove Lodge', 'Foxglove, OR', x.rollout::time,
  pg_temp.org('Team Oregon'), x.disc, x.vibe, x.clinic, 'team', 'e0000000-0000-0000-0000-000000000020',
  'a0000000-0000-0000-0000-000000000001'
from (values
  ('e0000000-0000-0000-0000-000000000021', 'off_bike', 'Welcome Dinner', 'Tacos, and a look at the weekend''s routes.',
   pg_temp.at(pg_temp.next(5) + 35, '18:30'), pg_temp.at(pg_temp.next(5) + 35, '20:30'), null, null::uuid, null, null),
  ('e0000000-0000-0000-0000-000000000022', 'ride', 'Camp Long Ride', 'The big one. Lunch stop halfway.',
   pg_temp.at(pg_temp.next(5) + 36, '09:00'), pg_temp.at(pg_temp.next(5) + 36, '14:00'), '09:30', pg_temp.disc('Road'), 'social', null),
  ('e0000000-0000-0000-0000-000000000023', 'community', 'Paceline Practice', 'Ride close, rotate smoothly.',
   pg_temp.at(pg_temp.next(5) + 36, '15:30'), pg_temp.at(pg_temp.next(5) + 36, '16:30'), null, pg_temp.disc('Road'), null, 'skills_clinic'),
  ('e0000000-0000-0000-0000-000000000024', 'ride', 'Sunday Recovery Spin', 'Easy, flat and short.',
   pg_temp.at(pg_temp.next(5) + 37, '10:00'), pg_temp.at(pg_temp.next(5) + 37, '11:30'), '10:00', pg_temp.disc('Road'), 'social', null)
) as x (id, type, title, description, starts_at, ends_at, rollout, disc, vibe, clinic);

insert into public.pace_groups (event_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, sort) values
  ('e0000000-0000-0000-0000-000000000022', 'Fast', 29.0, 33.8, 'Steady effort.', 'a0000000-0000-0000-0000-000000000004', null, 1),
  ('e0000000-0000-0000-0000-000000000022', 'Social', 20.9, 24.1, 'Plenty of stops.', 'a0000000-0000-0000-0000-000000000002',
   'a0000000-0000-0000-0000-000000000003', 2);
insert into public.event_links (event_id, kind, label, url, sort) values
  ('e0000000-0000-0000-0000-000000000020', 'other', 'Lodging', 'https://example.com/camp-lodging', 1),
  ('e0000000-0000-0000-0000-000000000020', 'other', 'Packing list', 'https://example.com/camp-packing', 2);
insert into public.rsvps (event_id, member_id, response, camp_days) values
  ('e0000000-0000-0000-0000-000000000020', 'a0000000-0000-0000-0000-000000000001', 'going', null),
  ('e0000000-0000-0000-0000-000000000020', 'a0000000-0000-0000-0000-000000000002', 'going', null),
  ('e0000000-0000-0000-0000-000000000020', 'a0000000-0000-0000-0000-000000000004', 'going', array[current_date + pg_temp.next(5) + 36]),
  ('e0000000-0000-0000-0000-000000000020', 'a0000000-0000-0000-0000-000000000006', 'maybe',
   array[current_date + pg_temp.next(5) + 36, current_date + pg_temp.next(5) + 37]);

-- Riley can't lead after all, and Sam isn't coming on Saturday
update public.rsvps set response = 'not_going'
where event_id = 'e0000000-0000-0000-0000-000000000016' and member_id = 'a0000000-0000-0000-0000-000000000004';
insert into public.rsvps (event_id, member_id, response) values
  ('e0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 'not_going');

-- Canceled: a whole event, and one date of the weekly ride
update public.events set canceled_at = now()
where id in ('e0000000-0000-0000-0000-000000000012', 'e0000000-0000-0000-0000-000000000103');

-- ---------------------------------------------------------------------------
-- Suggestions from members: two waiting, one added, one declined
-- ---------------------------------------------------------------------------

-- Café stops, on rides of any type. One is still to be decided.
update public.events e set cafe_stop = true, cafe_name = c.place, cafe_address = c.address
from (values
  ('e0000000-0000-0000-0000-000000000002'::uuid, 'The roastery', 'SE Division St, Portland'),
  ('e0000000-0000-0000-0000-000000000008', 'The roastery', 'SE Division St, Portland'),
  ('e0000000-0000-0000-0000-000000000013', 'The coffee cart', 'SE Water Ave, Portland'),
  ('e0000000-0000-0000-0000-000000000024', null, null)
) c(id, place, address) where c.id = e.id;

-- Subtypes
update public.events set subdiscipline_id = pg_temp.disc('Mountain', 'XC') where id = 'e0000000-0000-0000-0000-000000000016';
update public.events set subdiscipline_id = pg_temp.disc('Road', 'Hill climb') where id = 'e0000000-0000-0000-0000-000000000018';
update public.events set subdiscipline_id = pg_temp.disc('Road', 'Workout') where id = 'e0000000-0000-0000-0000-000000000010';

-- Vibes: one spicy ride that's still no-drop, one extra spicy, and two mixed
update public.events set vibe = 'spicy' where id = 'e0000000-0000-0000-0000-000000000010';
update public.events set vibe = 'extra_spicy' where id = 'e0000000-0000-0000-0000-000000000001';
update public.events set vibe = 'mixed'
where id in ('e0000000-0000-0000-0000-000000000016', 'e0000000-0000-0000-0000-000000000022');
update public.pace_groups set vibe = case when name in ('Climbers', 'Fast') then 'spicy' else 'social' end
where event_id in ('e0000000-0000-0000-0000-000000000016', 'e0000000-0000-0000-0000-000000000022');
update public.events set no_drop = true
where id::text like 'e0000000-0000-0000-0000-%' and type = 'ride'
  and (vibe in ('social', 'mixed') or id = 'e0000000-0000-0000-0000-000000000010');

-- The running club: a weekly run with a different lead on each date
insert into public.event_series (id, rrule, start_date, end_date, local_start_time, created_by)
values ('d0000000-0000-0000-0000-000000000002', 'FREQ=WEEKLY;BYDAY=WE',
  current_date + pg_temp.next(3), current_date + pg_temp.next(3) + 21, '18:00', 'a0000000-0000-0000-0000-000000000001');
insert into public.events (id, type, title, description, starts_at, ends_at, location_name, address, ride_area,
  organizer_id, vibe, no_drop, cafe_stop, cafe_name, cafe_address, audience, series_id, created_by, run_type)
select ('e0000000-0000-0000-0000-0000000002' || lpad(n::text, 2, '0'))::uuid, 'run', 'Not-So-Secret Run Club',
  'Easy miles along the river, then something warm. Runners of every speed are welcome.',
  pg_temp.at(pg_temp.next(3) + 7 * n, '18:00'), pg_temp.at(pg_temp.next(3) + 7 * n, '19:15'),
  'The fountain', 'SW Naito Pkwy, Portland', 'Eastbank Esplanade', pg_temp.org('Team Oregon'), 'social', true,
  true, 'The roastery', 'SE Division St, Portland', 'team',
  'd0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'road'
from generate_series(0, 3) n;
insert into public.event_options (event_id, name, distance_km, sort)
select id, '4 mi', 6.4, 1 from public.events where series_id = 'd0000000-0000-0000-0000-000000000002';
insert into public.pace_groups (event_id, option_id, name, speed_min_kph, speed_max_kph, description, lead_id, sort)
select o.event_id, o.id, g.name, g.slow, g.fast, g.description,
  case o.event_id || g.name
    when 'e0000000-0000-0000-0000-000000000200Easy' then 'a0000000-0000-0000-0000-000000000005'::uuid
    when 'e0000000-0000-0000-0000-000000000201Easy' then 'a0000000-0000-0000-0000-000000000002'::uuid
  end, g.sort
from public.event_options o
join public.events e on e.id = o.event_id and e.series_id = 'd0000000-0000-0000-0000-000000000002'
-- 10:30 to 12:00 per mile, and 8:00 to 9:00
cross join (values ('Easy', 8.047, 9.196, 'Chatty the whole way.', 1), ('Steady', 10.729, 12.070, 'Conversation gets shorter.', 2))
  as g (name, slow, fast, description, sort);

create or replace function pg_temp.day(days int) returns text language sql as
$$ select to_char(current_date + days, 'YYYY-MM-DD') $$;

insert into public.event_suggestions (id, member_id, form, note, status, reply, event_id, decided_by, decided_at, created_at) values
  ('50000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005',
   jsonb_build_object('type', 'ride', 'title', 'Bakery Loop', 'startDate', pg_temp.day(pg_temp.next(0) + 21), 'timing', 'set',
     'startTime', '09:30', 'endTime', '11:30', 'locationName', 'The bakery', 'address', 'SE Division St, Portland',
     'cafeStop', true, 'cafeName', 'The pastry shop', 'cafeAddress', 'SE Clinton St, Portland', 'vibe', 'social', 'noDrop', true, 'disciplineId', pg_temp.disc('Road'), 'subdisciplineId', '__none',
     'audience', 'community', 'units', 'mph',
     'description', 'A short loop that starts and ends with pastries.',
     'options', jsonb_build_array(jsonb_build_object('key', 'loop', 'distance', '18'))),
   'I can lead this one if someone else sweeps.', 'waiting', '', null, null, null, now() - interval '1 day'),
  ('50000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003',
   jsonb_build_object('type', 'off_bike', 'title', 'Stretch and Strength', 'startDate', pg_temp.day(pg_temp.next(1) + 14),
     'timing', 'set', 'startTime', '18:00', 'endTime', '18:45', 'locationType', 'virtual', 'virtualPlatform', 'Google Meet',
     'audience', 'team', 'description', 'A short weekly class for cyclists.',
     'repeat', jsonb_build_object('pattern', 'weekly', 'until', pg_temp.day(pg_temp.next(1) + 42))),
   '', 'waiting', '', null, null, null, now() - interval '3 hours'),
  ('50000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002',
   jsonb_build_object('type', 'ride', 'title', 'E-bike Social Ride', 'startDate', pg_temp.day(pg_temp.next(0)), 'timing', 'set',
     'startTime', '11:00', 'endTime', '13:00', 'audience', 'community'),
   '', 'approved', '', 'e0000000-0000-0000-0000-000000000013', 'a0000000-0000-0000-0000-000000000001',
   now() - interval '4 days', now() - interval '6 days'),
  ('50000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000004',
   jsonb_build_object('type', 'ride', 'title', 'Midnight Century', 'startDate', pg_temp.day(pg_temp.next(5) + 14), 'timing', 'set',
     'startTime', '23:30', 'audience', 'team'),
   'Who needs sleep?', 'declined', 'Fun idea! Let''s look at it again in summer, when it''s warmer.', null,
   'a0000000-0000-0000-0000-000000000001', now() - interval '2 days', now() - interval '5 days');

-- More waiting ones, of different kinds, from a bare idea to a full plan
insert into public.event_suggestions (id, member_id, form, note, status, created_at) values
  ('50000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000004',
   jsonb_build_object('type', 'race', 'title', 'Fernhollow Hill Climb', 'startDate', pg_temp.day(pg_temp.next(6) + 35), 'timing', 'set',
     'startTime', '08:00', 'locationName', 'Fernhollow Park', 'disciplineId', pg_temp.disc('Road'), 'subdisciplineId', pg_temp.disc('Road', 'Hill climb'),
     'registrationUrl', 'https://example.com/fernhollow', 'description', 'Short and steep. Four of us are already planning to go.'),
   'It isn''t on the OBRA calendar yet.', 'waiting', now() - interval '4 days'),
  ('50000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000006',
   jsonb_build_object('type', 'ride', 'title', 'WTFNB+ Coffee and Gravel', 'startDate', pg_temp.day(pg_temp.next(0) + 28), 'timing', 'set',
     'startTime', '10:00', 'endTime', '13:00', 'locationName', 'The coffee cart', 'address', 'SE Water Ave, Portland',
     'disciplineId', pg_temp.disc('Gravel'), 'subdisciplineId', '__none', 'vibe', 'social', 'noDrop', true, 'audience', 'team', 'wtfnbOnly', true,
     'cafeStop', true, 'cafeTbd', true, 'units', 'mph', 'options', jsonb_build_array(jsonb_build_object('key', 'loop', 'distance', '24')),
     'description', 'Mellow gravel for anyone who hasn''t tried it yet.'),
   'Could we do this every month if people like it?', 'waiting', now() - interval '2 days'),
  ('50000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000005',
   jsonb_build_object('type', 'run', 'title', 'Forest Park Trail Run', 'startDate', pg_temp.day(pg_temp.next(6) + 14), 'timing', 'set',
     'startTime', '08:30', 'endTime', '10:00', 'locationName', 'Lower trailhead', 'address', 'NW Thurman St, Portland',
     'vibe', 'spicy', 'audience', 'community', 'units', 'mph', 'options', jsonb_build_array(jsonb_build_object('key', 'loop', 'distance', '7')),
     'description', 'Hilly and probably muddy. Bring dry socks for after.'),
   '', 'waiting', now() - interval '9 hours'),
  ('50000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000003',
   jsonb_build_object('type', 'community', 'title', 'Fix a Flat Night', 'startDate', pg_temp.day(pg_temp.next(3) + 21), 'timing', 'set',
     'startTime', '18:30', 'endTime', '20:00', 'locationName', 'Cyclepath on NE MLK', 'address', '2436 NE Martin Luther King Jr Blvd, Portland',
     'audience', 'community', 'description', 'Everyone changes a tube themselves, start to finish.'),
   'I haven''t asked the shop yet. Does anyone on the board know who to talk to there? If they can''t host us, my garage fits about eight people, and I have two repair stands and plenty of old tubes to practice on.',
   'waiting', now() - interval '26 hours'),
  ('50000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000004',
   jsonb_build_object('type', 'off_bike', 'title', 'Bike Movie Night', 'startDate', pg_temp.day(pg_temp.next(5) + 21), 'timing', 'tbd', 'audience', 'team'),
   '', 'waiting', now() - interval '20 minutes');

-- Everyone who suggests an event has to choose an organizer
update public.event_suggestions s set form = s.form || jsonb_build_object('organizerId', o.id)
from public.organizers o
where s.id::text like '50000000-0000-0000-0000-%'
  and o.name = case when s.form->>'type' = 'race' then 'Unknown' else 'Team Oregon' end;

-- Made-up Slack links, for people who haven't added their own
update public.members set slack_url = 'https://example.slack.com/team/U000LEE'
where id = 'a0000000-0000-0000-0000-000000000002' and slack_url is null;
update public.members set slack_url = 'https://example.slack.com/team/U000MORGAN'
where id = 'a0000000-0000-0000-0000-000000000005' and slack_url is null;

-- Rides without pace groups have a lead and sweep for the entire ride
insert into public.pace_groups (event_id, name, whole_ride, lead_id)
select e.id, 'Entire ride', true,
  case when e.id = 'e0000000-0000-0000-0000-000000000013' then 'a0000000-0000-0000-0000-000000000004'::uuid end
from public.events e
where e.type = 'ride' and not exists (select 1 from public.pace_groups g where g.event_id = e.id);

-- ---------------------------------------------------------------------------
-- Volunteers, and last week's Rocket Ride with ratings
-- ---------------------------------------------------------------------------

insert into public.lead_offers (pace_group_id, role, member_id, note) values
  ('b0000000-0000-0000-0000-000000000002', 'lead', 'a0000000-0000-0000-0000-000000000004', 'I know this loop well.');
-- Several at once, some for the same spot, so the Admin page shows a busy week
insert into public.lead_offers (pace_group_id, role, member_id, note, created_at)
select g.id, v.role, ('a0000000-0000-0000-0000-00000000000' || v.member)::uuid, v.note, now() - v.ago
from (values
  ('001', 'B group', 'lead', 5, 'Happy to lead, as long as someone else knows the way back in the dark.', interval '2 days'),
  ('001', 'B group', 'sweep', 6, '', interval '5 hours'),
  ('018', 'Entire ride', 'lead', 3, 'I''ve ridden this climb on Rouvy a few times.', interval '1 day'),
  ('200', 'Steady', 'lead', 4, 'Training for a half marathon, so 8:30s suit me well.', interval '3 days'),
  ('101', 'Everyone', 'lead', 5, '', interval '6 hours'),
  ('101', 'Everyone', 'sweep', 3, 'I always end up at the back anyway!', interval '4 hours'),
  ('018', 'Entire ride', 'sweep', 6, 'I can sweep, but I need to leave by 7:15. If that''s too early, please give it to someone who can stay to the end. I''m free for the whole ride the week after.', interval '20 hours'),
  ('016', 'Climbers', 'lead', 5, 'I know every root on this trail.', interval '30 minutes')
) as v (event, pace_group, role, member, note, ago)
join public.pace_groups g on g.event_id = ('e0000000-0000-0000-0000-000000000' || v.event)::uuid and g.name = v.pace_group
where case v.role when 'lead' then g.lead_id else g.sweep_id end is null
on conflict (pace_group_id, role, member_id) do nothing;

-- People who said yes and then couldn't make it, for "Needs a lead or sweep" on the Admin page.
-- Saying "Not going" is what frees their spot, so this does the same.
create temp table stepped_down (event uuid, pace_group text, role text, member uuid);
insert into stepped_down
select ('e0000000-0000-0000-0000-000000000' || event)::uuid, pace_group, role, ('a0000000-0000-0000-0000-00000000000' || member)::uuid
from (values
  ('102', 'Everyone', 'lead', 2),
  ('102', 'Everyone', 'sweep', 3),
  ('202', 'Steady', 'sweep', 4),
  ('203', 'Easy', 'lead', 5),
  ('014', 'Entire ride', 'lead', 6)
) as v (event, pace_group, role, member);
update public.pace_groups g set lead_id = d.member from stepped_down d
where d.role = 'lead' and g.event_id = d.event and g.name = d.pace_group and g.lead_id is null and g.lead_out_id is null;
update public.pace_groups g set sweep_id = d.member from stepped_down d
where d.role = 'sweep' and g.event_id = d.event and g.name = d.pace_group and g.sweep_id is null and g.sweep_out_id is null;
update public.rsvps r set response = 'not_going' from stepped_down d
where r.event_id = d.event and r.member_id = d.member;
drop table stepped_down;

-- The latest Thursday before today, so it can still be rated
insert into public.events (id, type, title, description, starts_at, ends_at, location_name, address,
  organizer_id, discipline_id, vibe, audience, created_by)
select 'e0000000-0000-0000-0000-000000000030', 'ride', title, description,
  pg_temp.at(d.days, '18:00'), pg_temp.at(d.days, '20:00'), location_name, address,
  organizer_id, discipline_id, vibe, audience, created_by
from public.events, (select pg_temp.next(4) % 7 - 7 as days) d
where id = 'e0000000-0000-0000-0000-000000000001';
insert into public.pace_groups (event_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, sort) values
  ('e0000000-0000-0000-0000-000000000030', 'A group', 35.4, 40.2, 'Race pace, pace-lines.',
   'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 1);
insert into public.rsvps (event_id, member_id, response)
select 'e0000000-0000-0000-0000-000000000030', id, 'going' from public.members
where id in ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004',
             'a0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000006');

-- Three people rated it, which is enough to show the average and for Lee to earn a title
insert into public.attendance (event_id, member_id, attended)
select 'e0000000-0000-0000-0000-000000000030', id, true from public.members
where id in ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000006');
insert into public.event_ratings (event_id, member_id, stars, spice, comment) values
  ('e0000000-0000-0000-0000-000000000030', 'a0000000-0000-0000-0000-000000000001', 5, 3, ''),
  ('e0000000-0000-0000-0000-000000000030', 'a0000000-0000-0000-0000-000000000004', 5, 3, 'Best one yet. More of these!'),
  ('e0000000-0000-0000-0000-000000000030', 'a0000000-0000-0000-0000-000000000006', 4, 2, 'Great ride, but the meeting spot was dark.');
insert into public.lead_ratings (event_id, member_id, rated_id, stars, praise, comment) values
  ('e0000000-0000-0000-0000-000000000030', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 5, '{spice,pace}', ''),
  ('e0000000-0000-0000-0000-000000000030', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 5, '{spice}', 'Perfect pace-line calls.'),
  ('e0000000-0000-0000-0000-000000000030', 'a0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000002', 4, '{spice,route}', 'Clear about the plan from the start.'),
  ('e0000000-0000-0000-0000-000000000030', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000003', 5, '{together}', '');

-- Past events were added before they took place, which is what locks them (see event_locked)
update public.events set created_at = starts_at - interval '14 days'
where id::text like 'e0000000-0000-0000-0000-%' and starts_at < now();
