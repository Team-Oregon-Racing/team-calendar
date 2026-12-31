-- Checks the admin event form's save function (see the admin_save_event migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('ada@example.com', 'Ada Admin', 'admin'),
  ('max@example.com', 'Max Member', 'member');

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ada@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b9', 'max@example.com', 'authenticated', 'authenticated');

create temporary table saved (id uuid, option_id uuid, group_id uuid);
grant all on saved to authenticated;

-- A member can't save events.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b9","role":"authenticated"}', true);

select throws_ok(
  $$ select public.admin_save_event('{"type":"ride","title":"Sneaky","start_date":"2027-03-02"}') $$,
  'P0001', 'Only admins and event managers can add or change events.',
  'A member cannot save an event'
);

-- An admin creates a ride with a distance, a pace group with a lead, and links.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);

insert into saved (id) select public.admin_save_event($json$
{
  "type": "ride", "title": "  Spring Ride  ", "description": "Bring lights.",
  "start_date": "2027-03-02", "start_time": "18:00", "end_time": "20:00",
  "location_type": "in_person", "location_name": "Shop",
  "vibe": "social", "no_drop": true, "new_organizer": "team oregon",
  "options": [{ "key": "new-1", "name": "40 mi", "distance_km": 64.4 }],
  "pace_groups": [{ "option_key": "new-1", "name": "B group", "speed_min_kph": 25, "speed_max_kph": 28,
                    "lead_id": "00000000-0000-0000-0000-0000000000b9" }],
  "links": [
    { "option_key": "new-1", "kind": "ridewithgps", "label": "Route", "url": "https://example.com/route" },
    { "label": "Shop page", "url": "https://example.com/shop" }
  ]
}
$json$);

update saved set
  option_id = (select id from public.event_options where event_id = saved.id),
  group_id = (select id from public.pace_groups where event_id = saved.id);

select is((select title from public.events where id = (select id from saved)), 'Spring Ride', 'The title is trimmed');

select is(
  (select starts_at from public.events where id = (select id from saved)),
  '2027-03-03 02:00:00+00'::timestamptz,
  '6:00 PM in Oregon in March is stored as 02:00 the next day in UTC'
);

select is(
  (select ends_at from public.events where id = (select id from saved)),
  '2027-03-03 04:00:00+00'::timestamptz,
  'An end time with no end date ends the same day'
);

select is(
  (select o.name from public.events e join public.organizers o on o.id = e.organizer_id where e.id = (select id from saved)),
  'Team Oregon',
  'A new organizer that matches an existing one, ignoring capitals, uses the existing one'
);

select is(
  (select option_id from public.pace_groups where id = (select group_id from saved)),
  (select option_id from saved),
  'The pace group sits under its distance'
);

select is(
  (select count(*)::int from public.event_links where event_id = (select id from saved) and option_id = (select option_id from saved)),
  1, 'The route link belongs to the distance'
);

select is(
  (select response || ' ' || (pace_group_id = (select group_id from saved))::text
   from public.rsvps where event_id = (select id from saved) and member_id = '00000000-0000-0000-0000-0000000000b9'),
  'going true',
  'The assigned lead is signed up as going in that pace group'
);

-- Editing keeps the distance and pace group (so replies stay attached),
-- drops the link left off the form, and adds a new distance.
select lives_ok(
  format($f$ select public.admin_save_event(%L) $f$, jsonb_build_object(
    'id', (select id from saved), 'type', 'ride', 'new_organizer', 'Team Oregon', 'title', 'Spring Ride',
    'start_date', '2027-03-02', 'start_time', '18:30',
    'options', jsonb_build_array(
      jsonb_build_object('id', (select option_id from saved), 'key', (select option_id from saved), 'name', '45 mi', 'distance_km', 72.4),
      jsonb_build_object('key', 'new-2', 'name', '25 mi', 'distance_km', 40.2)
    ),
    'pace_groups', jsonb_build_array(
      jsonb_build_object('id', (select group_id from saved), 'option_key', (select option_id from saved), 'name', 'B group',
                         'lead_id', '00000000-0000-0000-0000-0000000000b9')
    ),
    'links', '[]'::jsonb
  )),
  'An admin can edit the event'
);

select is((select name from public.event_options where id = (select option_id from saved)), '45 mi', 'The existing distance is renamed, not replaced');
select is((select count(*)::int from public.event_options where event_id = (select id from saved)), 2, 'The new distance is added');
select is((select count(*)::int from public.event_links where event_id = (select id from saved)), 0, 'Links left off the form are removed');
select is(
  (select pace_group_id from public.rsvps where event_id = (select id from saved) and member_id = '00000000-0000-0000-0000-0000000000b9'),
  (select group_id from saved),
  'The lead''s reply is still attached to the same pace group'
);
select is((select ends_at from public.events where id = (select id from saved)), null, 'Clearing the end time clears the end');

select throws_ok(
  format($f$ select public.admin_save_event(%L) $f$, jsonb_build_object(
    'id', (select id from saved), 'type', 'ride', 'new_organizer', 'Team Oregon', 'title', 'Spring Ride',
    'start_date', '2027-03-02', 'start_time', '18:30', 'end_date', '2027-03-02', 'end_time', '17:00'
  )),
  'P0001', 'The end must be after the start.',
  'An end before the start is refused'
);

select throws_ok(
  format($f$ select public.admin_save_event(%L) $f$, jsonb_build_object(
    'id', (select id from saved), 'type', 'ride', 'new_organizer', 'Team Oregon', 'title', 'Spring Ride', 'start_date', '2027-03-02',
    'wtfnb_only', true,
    'options', jsonb_build_array(jsonb_build_object('id', (select option_id from saved), 'key', (select option_id from saved), 'name', '45 mi')),
    'pace_groups', jsonb_build_array(
      jsonb_build_object('id', (select group_id from saved), 'option_key', (select option_id from saved), 'name', 'B group',
                         'lead_id', '00000000-0000-0000-0000-0000000000b9')
    )
  )),
  'P0001', 'Leads and sweeps on a WTFNB+ only event must be WTFNB+ members.',
  'A WTFNB+ only event refuses a lead who isn''t WTFNB+'
);

reset role;
select * from finish();
rollback;
