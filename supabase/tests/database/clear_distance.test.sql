-- Checks that emptying a ride's distance keeps its pace groups, replies and links (see the no_lead_needed migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(6);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member'),
  ('lou@example.com', 'Lou Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f2', 'lou@example.com', 'authenticated', 'authenticated');
create function pg_temp.sign_in(who text) returns void language sql as
$$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s","role":"authenticated"}', who), true) $$;
create function pg_temp.form(extra jsonb) returns jsonb language sql as
$$ select jsonb_build_object('type', 'ride', 'title', 'Spin', 'vibe', 'social', 'audience', 'team',
  'start_date', (now() + interval '5 days')::date, 'start_time', '09:00',
  'organizer_id', (select id from public.organizers where is_team),
  'discipline_id', (select id from public.disciplines where name = 'Road' and parent_id is null),
  'pace_groups', jsonb_build_array(jsonb_build_object('name', 'Entire ride', 'whole_ride', true,
    'lead_id', '00000000-0000-0000-0000-0000000000f1'))) || extra $$;
create temp table made (name text, id uuid);
grant all on made to authenticated;
create function pg_temp.ev(n text) returns public.events language sql as
$$ select e from public.events e join made m on m.id = e.id where m.name = n $$;
create function pg_temp.spot(n text) returns public.pace_groups language sql as
$$ select g from public.pace_groups g join made m on m.id = g.event_id where m.name = n $$;

set local role authenticated;
select pg_temp.sign_in('e9');
insert into made select 'ride', public.admin_save_event(pg_temp.form('{
  "options": [{"key": "a", "name": "40 mi", "distance_km": 64.4}, {"key": "b", "name": "20 mi", "distance_km": 32.2}],
  "pace_groups": [{"option_key": "a", "name": "A group"}, {"option_key": "b", "name": "B group"}],
  "links": [{"option_key": "a", "kind": "other", "label": "Route", "url": "https://example.com/route"}]}'));
create temp table kept as
  select g.id as group_id, (select l.id from public.event_links l where l.event_id = m.id) as link_id, m.id as event_id
  from made m join public.pace_groups g on g.event_id = m.id and g.name = 'A group';
select pg_temp.sign_in('f2');
insert into public.rsvps (event_id, member_id, response, pace_group_id)
  select event_id, '00000000-0000-0000-0000-0000000000f2', 'going', group_id from kept;

select pg_temp.sign_in('e9');
select lives_ok($$ select public.admin_save_event(pg_temp.form(jsonb_build_object('id', event_id, 'options', '[]'::jsonb,
  'pace_groups', jsonb_build_array(jsonb_build_object('id', group_id, 'option_key', '', 'name', 'A group')),
  'links', jsonb_build_array(jsonb_build_object('id', link_id, 'option_key', '', 'kind', 'other', 'label', 'Route', 'url', 'https://example.com/route'))))) from kept $$,
  'the distance can be emptied');
select is((select count(*)::int from public.event_options o join kept k on k.event_id = o.event_id), 0, 'the distances are gone');
select results_eq($$ select g.id, g.option_id from public.pace_groups g join kept k on k.event_id = g.event_id $$,
  $$ select group_id, null::uuid from kept $$, 'the pace group stays, now for the whole ride');
select is((select r.pace_group_id from public.rsvps r join kept k on k.event_id = r.event_id where r.member_id = '00000000-0000-0000-0000-0000000000f2'),
  (select group_id from kept), 'and whoever picked it is still in it');
select is((select count(*)::int from public.event_links l join kept k on k.link_id = l.id where l.option_id is null), 1, 'the route link stays');
select is((select count(*)::int from public.pace_groups g join kept k on k.event_id = g.event_id where g.name = 'B group'), 0, 'a group that was removed still goes');

select * from finish();
rollback;
