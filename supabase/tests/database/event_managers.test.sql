-- Event managers add any event, and look after Team Oregon's and the ones they added
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(28);

-- Made-up people (never real members). Person 1 is an admin, 2 an event manager, 3 a member, 4 a WTFNB+ member.
insert into public.invites (email, full_name, role)
select 'p' || n || '@example.com', 'Person ' || n, (array['admin', 'event_manager', 'member', 'member'])[n] from generate_series(1, 4) n;
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-0000000000e' || n)::uuid, 'p' || n || '@example.com', 'authenticated', 'authenticated' from generate_series(1, 4) n;
create function pg_temp.who(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000e' || n)::uuid $$;
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.ev(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000001a' || n)::uuid $$;
update public.members set wtfnb = true where id = pg_temp.who(4);

insert into public.organizers (id, name) values ('00000000-0000-0000-0000-0000000002a1', 'Some Other Club');
create function pg_temp.team() returns uuid language sql as $$ select id from public.organizers where is_team limit 1 $$;
create function pg_temp.other() returns uuid language sql as $$ select '00000000-0000-0000-0000-0000000002a1'::uuid $$;

-- 1: a Team Oregon ride, 2: another club's event, 3: an admins only Team Oregon event,
-- 4: a past Team Oregon event, 5: another club's past event.
insert into public.events (id, type, title, starts_at, organizer_id, vibe, audience)
values
  (pg_temp.ev(1), 'ride', 'Team ride', now() + interval '3 days', pg_temp.team(), 'social', null),
  (pg_temp.ev(2), 'off_bike', 'Their party', now() + interval '3 days', pg_temp.other(), null, null),
  (pg_temp.ev(3), 'off_bike', 'Board meeting', now() + interval '3 days', pg_temp.team(), null, 'admins'),
  (pg_temp.ev(4), 'off_bike', 'Team social', now() - interval '2 days', pg_temp.team(), null, null),
  (pg_temp.ev(5), 'off_bike', 'Their social', now() - interval '2 days', pg_temp.other(), null, null);
insert into public.pace_groups (id, event_id, name) values (pg_temp.ev(9), pg_temp.ev(1), 'A');

set local role authenticated;
select pg_temp.become(2);

select lives_ok(
  format($f$ select admin_save_event(%L) $f$, jsonb_build_object(
    'type', 'off_bike', 'title', 'New social', 'start_date', '2027-03-02', 'organizer_id', pg_temp.team())),
  'An event manager can add a Team Oregon event');
select lives_ok(
  format($f$ select admin_save_event(%L) $f$, jsonb_build_object(
    'type', 'off_bike', 'title', 'Not ours', 'start_date', '2027-03-02', 'organizer_id', pg_temp.other(),
    'options', jsonb_build_array(jsonb_build_object('key', 'a', 'name', 'Short')))),
  'And another organizer''s event, with its details');
select lives_ok(
  format($f$ select admin_save_event(%L) $f$, jsonb_build_object(
    'id', (select id from public.events where title = 'Not ours'),
    'type', 'off_bike', 'title', 'Still not ours', 'start_date', '2027-03-03', 'organizer_id', pg_temp.other())),
  'And change it afterwards');
select isnt_empty($$ select 1 from public.events where title = 'Still not ours' $$, 'The change is saved');
select throws_ok(
  format($f$ select admin_save_event(%L) $f$, jsonb_build_object(
    'type', 'off_bike', 'title', 'Secret', 'start_date', '2027-03-02', 'organizer_id', pg_temp.team(), 'audience', 'admins')),
  'P0001', 'Only admins can add admin only events.',
  'But not an admins only event');
select throws_ok(
  $$ insert into public.events (type, title, starts_at, organizer_id, created_by, audience)
     values ('off_bike', 'Secret', now(), pg_temp.other(), pg_temp.who(2), 'admins') $$, '42501', null, 'Not directly, either');
select throws_ok(
  $$ insert into public.events (type, title, starts_at, organizer_id, created_by)
     values ('off_bike', 'In another name', now(), pg_temp.other(), pg_temp.who(1)) $$, '42501', null,
  'Or another organizer''s event in someone else''s name');
select lives_ok(
  format($f$ select admin_save_event(%L) $f$, jsonb_build_object(
    'type', 'off_bike', 'title', 'New club', 'start_date', '2027-03-02', 'new_organizer', 'Brand New Club')),
  'They can add an organizer with an event');
select throws_ok($$ insert into public.organizers (name, is_team) values ('Fake team', true) $$, '42501', null,
  'But not one that counts as the team');
update public.organizers set name = 'Renamed' where id = pg_temp.other();
select is((select name from public.organizers where id = pg_temp.other()), 'Some Other Club', 'Or rename one');
select lives_ok(
  format($f$ select admin_save_events(%L, %L) $f$,
    jsonb_build_array(
      jsonb_build_object('type', 'off_bike', 'title', 'Weekly', 'start_date', '2027-03-02', 'organizer_id', pg_temp.team()),
      jsonb_build_object('type', 'off_bike', 'title', 'Weekly', 'start_date', '2027-03-09', 'organizer_id', pg_temp.team())),
    jsonb_build_object('rrule', 'FREQ=WEEKLY', 'start_date', '2027-03-02', 'end_date', '2027-03-09')),
  'And repeating Team Oregon events');

update public.events set title = 'Better team ride', canceled_at = now() where id = pg_temp.ev(1);
select is((select title from public.events where id = pg_temp.ev(1)), 'Better team ride', 'They can change and cancel a Team Oregon event');
update public.events set title = 'Hacked' where id = pg_temp.ev(2);
reset role;
select is((select title from public.events where id = pg_temp.ev(2)), 'Their party', 'But not another club''s event');
set local role authenticated;
select pg_temp.become(2);
select throws_ok('update public.events set organizer_id = pg_temp.other() where id = pg_temp.ev(4)', '42501', null,
  'Or hand a Team Oregon event to another organizer');
select throws_ok(
  format($f$ select admin_save_event(%L) $f$, jsonb_build_object(
    'id', pg_temp.ev(1), 'type', 'off_bike', 'title', 'Given away', 'start_date', '2027-03-02', 'organizer_id', pg_temp.other())),
  'P0001', 'Only admins can give a Team Oregon event to another organizer.', 'The form says so');
select is_empty('select 1 from public.events where id = pg_temp.ev(3)', 'They don''t see admins only events');

reset role;
update public.events set canceled_at = null where id = pg_temp.ev(1);
set local role authenticated;
select pg_temp.become(2);
update public.pace_groups set lead_id = pg_temp.who(3) where id = pg_temp.ev(9);
select is((select lead_id from public.pace_groups where id = pg_temp.ev(9)), pg_temp.who(3), 'They can choose a lead');
select is(start_editing(pg_temp.ev(1)), null, 'And take a turn editing');
select throws_ok('select start_editing(pg_temp.ev(2))', '42501', 'Only admins and event managers can change events.',
  'But not on another club''s event they didn''t add');

select lives_ok('select admin_update_attendance(pg_temp.ev(4), array[pg_temp.who(3)], ''{}'')', 'They can fix who was there');
select isnt_empty('select 1 from public.attendance where event_id = pg_temp.ev(4) and member_id = pg_temp.who(3)', 'And see it');
select throws_ok('select admin_update_attendance(pg_temp.ev(5), array[pg_temp.who(3)], ''{}'')', '42501',
  'Only admins and event managers can do this.', 'But not for another club''s event they didn''t add');

select ok(pg_temp.who(4) in (select * from wtfnb_members()), 'They know who can lead a WTFNB+ only ride');
select throws_ok('update public.members set role = ''admin'' where id = auth.uid()', 'P0001',
  'Only admins can change roles, emails or membership.', 'They can''t make themselves an admin');
select is_empty('select 1 from public.invites', 'Or see invites');
select throws_ok('insert into public.invites (email, full_name) values (''new@example.com'', ''New'')', '42501', null, 'Or invite people');

select pg_temp.become(3);
select throws_ok(
  format($f$ select admin_save_event(%L) $f$, jsonb_build_object(
    'type', 'off_bike', 'title', 'Mine', 'start_date', '2027-03-02', 'organizer_id', pg_temp.team())),
  'P0001', 'Only admins and event managers can add or change events.', 'Members still can''t add events');

select pg_temp.become(1);
select isnt_empty('select 1 from public.events where id = pg_temp.ev(3)', 'Admins still see everything');

select * from finish();
rollback;
