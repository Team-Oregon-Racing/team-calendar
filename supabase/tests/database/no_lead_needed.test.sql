-- Checks events that don't need a lead or sweep (see the no_lead_needed migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(13);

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
insert into made select 'needs', public.admin_save_event(pg_temp.form('{}'));
insert into made select 'none', public.admin_save_event(pg_temp.form('{"no_leads": true}'));
insert into made select 'race', public.admin_save_event(pg_temp.form('{"type": "race", "no_leads": true, "pace_groups": []}'));

select is((pg_temp.ev('needs')).no_leads, false, 'a ride needs a lead unless it says otherwise');
select isnt((pg_temp.spot('needs')).lead_id, null, 'so it keeps the one chosen');
select is((pg_temp.ev('none')).no_leads, true, 'a ride can need none');
select is((pg_temp.spot('none')).lead_id, null, 'so one that is sent anyway is left out');
select is((pg_temp.ev('race')).no_leads, false, 'only rides and runs say so');

-- Volunteering
select pg_temp.sign_in('f2');
select throws_ok($$ select public.offer_to_lead((pg_temp.spot('none')).id, 'lead') $$,
  'This event doesn''t need a lead or sweep.', 'nobody can volunteer for a spot that is not needed');
select lives_ok($$ select public.offer_to_lead((pg_temp.spot('needs')).id, 'sweep') $$, 'others still take volunteers');

-- Saying so later
select pg_temp.sign_in('e9');
select public.admin_save_event(pg_temp.form(jsonb_build_object('id', (pg_temp.ev('needs')).id, 'no_leads', true,
  'pace_groups', jsonb_build_array(jsonb_build_object('id', (pg_temp.spot('needs')).id, 'name', 'Entire ride',
    'lead_id', '00000000-0000-0000-0000-0000000000f1')))));
select is((pg_temp.spot('needs')).lead_id, null, 'saying so later takes the lead off');
select is((select count(*)::int from public.rsvps where event_id = (pg_temp.ev('needs')).id), 1, 'who is still going');
select is((select status from public.lead_offers where pace_group_id = (pg_temp.spot('needs')).id), 'declined', 'a waiting offer is answered');
select is((select reply from public.lead_offers where pace_group_id = (pg_temp.spot('needs')).id),
  'This event doesn''t need a lead or sweep after all.', 'with the reason');
select public.admin_save_event(pg_temp.form(jsonb_build_object('id', (pg_temp.ev('needs')).id)) - 'pace_groups');
select is((pg_temp.ev('needs')).no_leads, true, 'a form that does not mention it leaves it alone');
select public.admin_save_event(pg_temp.form(jsonb_build_object('id', (pg_temp.ev('needs')).id, 'no_leads', false)));
select isnt((pg_temp.spot('needs')).lead_id, null, 'and it can need one again');

select * from finish();
rollback;
