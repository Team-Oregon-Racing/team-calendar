-- Sample data for local development and staging testing.
-- Every person here is made up. Never put real member data in this file:
-- the repository is public.
--
-- Loaded automatically by `npx supabase db reset`.
-- Dates are relative to today, so there are always upcoming and past events.

-- ---------------------------------------------------------------------------
-- Test personas (match the "Test as" switcher)
-- ---------------------------------------------------------------------------

insert into public.invites (email, full_name, role) values
  ('alex.admin@example.com', 'Alex Admin', 'admin'),
  ('lee.lead@example.com', 'Lee Lead', 'member'),
  ('sam.sweep@example.com', 'Sam Sweep', 'member'),
  ('riley.racer@example.com', 'Riley Racer', 'member'),
  ('morgan.member@example.com', 'Morgan Member', 'member'),
  ('wren.wtfnb@example.com', 'Wren WTFNB', 'member'),
  -- Invited but has not signed in yet
  ('nia.new@example.com', 'Nia New', 'member');

-- Auth accounts. Signing in locally sends the magic link to Mailpit
-- (http://127.0.0.1:54324), not to a real inbox.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated', p.email, '',
  now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', '', '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'alex.admin@example.com'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'lee.lead@example.com'),
  ('a0000000-0000-0000-0000-000000000003'::uuid, 'sam.sweep@example.com'),
  ('a0000000-0000-0000-0000-000000000004'::uuid, 'riley.racer@example.com'),
  ('a0000000-0000-0000-0000-000000000005'::uuid, 'morgan.member@example.com'),
  ('a0000000-0000-0000-0000-000000000006'::uuid, 'wren.wtfnb@example.com')
) as p (id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from auth.users u
where u.email like '%@example.com';

update public.members set wtfnb = true
where email in ('wren.wtfnb@example.com', 'alex.admin@example.com');
update public.members set units = 'km' where email = 'riley.racer@example.com';

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------

-- Helper: a date at a local Oregon time, N days from today.
create function pg_temp.at(days int, local_time text)
returns timestamptz
language sql
as $$
  select ((current_date + days)::text || ' ' || local_time)::timestamp
         at time zone 'America/Los_Angeles';
$$;

-- Days from today to the next given weekday (0 = Sunday), 1 to 7, so a
-- "Saturday" ride really is on a Saturday.
create function pg_temp.next(dow int) returns int language sql as
$$ select (dow - extract(dow from current_date)::int + 6) % 7 + 1 $$;

create function pg_temp.org(n text) returns uuid language sql as
$$ select id from public.organizers where name = n $$;

create function pg_temp.disc(parent text, sub text default null) returns uuid language sql as
$$ select d.id from public.disciplines d
   left join public.disciplines p on p.id = d.parent_id
   where (sub is null and d.parent_id is null and d.name = parent)
      or (sub is not null and p.name = parent and d.name = sub) $$;

-- Race names are made up on purpose, so they never clash with the real races
-- imported from OBRA.
insert into public.events (
  id, type, title, description, starts_at, ends_at, location_name, address,
  organizer_id, discipline_id, subdiscipline_id, ride_type, registration_url,
  wtfnb_only, created_by
) values
  -- Upcoming group rides
  ('e0000000-0000-0000-0000-000000000001', 'ride', 'Tuesday Night Worlds',
   'Fast-paced weeknight loop out to Sauvie Island. Lights required after October.',
   pg_temp.at(pg_temp.next(2), '18:00'), pg_temp.at(pg_temp.next(2), '20:00'), 'Cyclepath', 'NE Alberta St, Portland',
   pg_temp.org('Cyclepath'), pg_temp.disc('Road'), null, 'spirited', null, false,
   'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', 'ride', 'Saturday Coffee Ride',
   'Easy social pace with a café stop. Everyone welcome.',
   pg_temp.at(pg_temp.next(6), '09:00'), pg_temp.at(pg_temp.next(6), '12:00'), 'River City Bicycles', 'SE Martin Luther King Jr Blvd, Portland',
   pg_temp.org('River City Bicycles'), pg_temp.disc('Road'), null, 'cafe', null, false,
   'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000003', 'ride', 'WTFNB+ Gravel Explorer',
   'No-drop gravel ride for WTFNB+ riders.',
   pg_temp.at(pg_temp.next(0) + 7, '09:30'), pg_temp.at(pg_temp.next(0) + 7, '13:00'), 'Forest Park, Leif Erikson trailhead', 'NW Thurman St, Portland',
   pg_temp.org('Team Oregon'), pg_temp.disc('Gravel'), null, 'no_drop', null, true,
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
   pg_temp.at(pg_temp.next(6) - 14, '09:00'), pg_temp.at(pg_temp.next(6) - 14, '12:00'), 'River City Bicycles', 'SE Martin Luther King Jr Blvd, Portland',
   pg_temp.org('River City Bicycles'), pg_temp.disc('Road'), null, 'cafe', null, false,
   'a0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000009', 'race', 'Pumpkin Patch CX #1',
   'Season opener.',
   pg_temp.at(pg_temp.next(0) - 35, '09:00'), pg_temp.at(pg_temp.next(0) - 35, '16:00'), 'Pumpkin Patch Farm', 'Foxglove, OR',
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
where id in ('e0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000006',
             'e0000000-0000-0000-0000-000000000008');
update public.events set
  ride_area = 'Leif Erikson Drive, Forest Park', rollout_time = '10:00',
  location_name = 'The bike shop on Thurman', address = 'NW Thurman St, Portland',
  end_name = 'The food carts', end_address = 'NW 23rd Ave, Portland'
where id = 'e0000000-0000-0000-0000-000000000003';

-- A recurring event: a weekly ride with six dates, each with its own pace group
insert into public.event_series (id, rrule, start_date, end_date, local_start_time, created_by)
values ('d0000000-0000-0000-0000-000000000001', 'FREQ=WEEKLY;BYDAY=TU',
  current_date + pg_temp.next(2), current_date + pg_temp.next(2) + 35, '17:45', 'a0000000-0000-0000-0000-000000000001');

insert into public.events (id, type, title, description, starts_at, ends_at, location_name, address, rollout_time,
  organizer_id, discipline_id, ride_type, audience, series_id, created_by)
select ('e0000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'ride', 'Tuesday No-Drop',
  'Easy weeknight loop. Bring lights.', pg_temp.at(pg_temp.next(2) + 7 * n, '17:45'), pg_temp.at(pg_temp.next(2) + 7 * n, '19:30'),
  'The fountain', 'SW Naito Pkwy, Portland', '18:00', pg_temp.org('Team Oregon'), pg_temp.disc('Road'), 'no_drop', 'team',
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
   'Café 45', 24.1, 27.4, 'Chatty pace.', 'a0000000-0000-0000-0000-000000000002', null, 1),
  ('b0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000003', null,
   'Explorers', 16.1, 20.9, 'Everyone together, regroups at every turn.', 'a0000000-0000-0000-0000-000000000006', null, 1);

insert into public.event_links (event_id, option_id, kind, label, url, sort) values
  ('e0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'ridewithgps', '40 mi route', 'https://example.com/routes/tnw-40', 1),
  ('e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000002', 'strava', '25 mi route', 'https://example.com/routes/coffee-25', 1),
  ('e0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003', 'strava', '45 mi route', 'https://example.com/routes/coffee-45', 2),
  ('e0000000-0000-0000-0000-000000000004', null, 'other', 'Race flyer', 'https://example.com/foxglove-omnium-flyer', 1);

-- ---------------------------------------------------------------------------
-- RSVPs (leads and sweeps were RSVP'd automatically above)
-- ---------------------------------------------------------------------------

insert into public.rsvps (event_id, member_id, response, option_id, pace_group_id) values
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
