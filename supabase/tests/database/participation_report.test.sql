-- Checks who counts in the participation reports (see the participation_report migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(27);

insert into public.invites (email, full_name, role) values
  ('ada@example.com', 'Ada Admin', 'admin'), ('max@example.com', 'Max Member', 'member'),
  ('zoe@example.com', 'Zoe Member', 'member'), ('kit@example.com', 'Kit Member', 'member');
create function pg_temp.m(n int) returns uuid language sql as
$$ select ('00000000-0000-0000-0000-0000000000' || (array['a7','b7','c7','d7'])[n])::uuid $$;
insert into auth.users (id, email, aud, role) values
  (pg_temp.m(1), 'ada@example.com', 'authenticated', 'authenticated'), (pg_temp.m(2), 'max@example.com', 'authenticated', 'authenticated'),
  (pg_temp.m(3), 'zoe@example.com', 'authenticated', 'authenticated'), (pg_temp.m(4), 'kit@example.com', 'authenticated', 'authenticated');

create function pg_temp.id(n int) returns uuid language sql as
$$ select ('0bad0000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
-- One event of the report, for two years long past, away from any sample events.
create function pg_temp.ev(n int) returns jsonb language sql as
$$ select e from jsonb_array_elements(public.participation('2001-01-01', '2002-12-31')->'events') e where e->>'id' = pg_temp.id(n)::text $$;
create function pg_temp.person(n int, who int) returns jsonb language sql as
$$ select p from jsonb_array_elements(pg_temp.ev(n)->'people') p where p->>'id' = pg_temp.m(who)::text $$;

insert into public.organizers (id, name, is_team) values (pg_temp.id(80), 'Test Other Club', false);
insert into public.events (id, type, title, starts_at, ends_at, organizer_id, audience, canceled_at, camp_id) values
  (pg_temp.id(1), 'ride', 'Team ride', '2001-03-03 09:00-08', null, (select id from public.organizers where is_team limit 1), null, null, null),
  (pg_temp.id(2), 'race', 'Race', '2001-04-04 09:00-08', null, pg_temp.id(80), null, null, null),
  (pg_temp.id(3), 'race', 'Race nobody went to', '2001-04-05 09:00-08', null, pg_temp.id(80), null, null, null),
  (pg_temp.id(4), 'ride', 'Team ride nobody went to', '2001-04-06 09:00-08', null, (select id from public.organizers where is_team limit 1), null, null, null),
  (pg_temp.id(5), 'ride', 'Canceled', '2001-04-07 09:00-08', null, (select id from public.organizers where is_team limit 1), null, now(), null),
  (pg_temp.id(6), 'off_bike', 'Board', '2001-04-08 09:00-08', null, (select id from public.organizers where is_team limit 1), 'admins', null, null),
  (pg_temp.id(7), 'camp', 'Camp', '2001-05-01 09:00-08', '2001-05-03 17:00-08', (select id from public.organizers where is_team limit 1), null, null, null),
  -- Late on the last day of 2001 in Portland, which is already 2002 in UTC
  (pg_temp.id(9), 'ride', 'New Year''s Eve', '2001-12-31 22:00-08', null, (select id from public.organizers where is_team limit 1), null, null, null);
insert into public.events (id, type, title, starts_at, organizer_id, camp_id) values
  (pg_temp.id(8), 'ride', 'Camp ride', '2001-05-02 09:00-08', (select id from public.organizers where is_team limit 1), pg_temp.id(7));

-- Past events can't take replies any more, so skip the checks for these.
set local session_replication_role = replica;
update public.members set wtfnb = (id = pg_temp.m(3)) where id in (pg_temp.m(1), pg_temp.m(2), pg_temp.m(3), pg_temp.m(4));
insert into public.rsvps (event_id, member_id, response, racing, volunteering) values
  (pg_temp.id(1), pg_temp.m(1), 'going', false, false),
  (pg_temp.id(1), pg_temp.m(2), 'going', false, false),
  (pg_temp.id(1), pg_temp.m(3), 'maybe', false, false),
  (pg_temp.id(2), pg_temp.m(2), 'registered', true, false),
  (pg_temp.id(2), pg_temp.m(3), 'considering', true, false),
  (pg_temp.id(2), pg_temp.m(4), 'going', false, true),
  (pg_temp.id(5), pg_temp.m(2), 'going', false, false),
  (pg_temp.id(6), pg_temp.m(1), 'going', false, false),
  (pg_temp.id(7), pg_temp.m(2), 'going', false, false),
  (pg_temp.id(8), pg_temp.m(2), 'going', false, false);
insert into public.attendance (event_id, member_id, attended, added_by) values
  (pg_temp.id(1), pg_temp.m(2), false, null),
  (pg_temp.id(1), pg_temp.m(4), true, pg_temp.m(1)),
  (pg_temp.id(2), pg_temp.m(2), true, null),
  (pg_temp.id(8), pg_temp.m(2), true, null);
insert into public.race_results (event_id, member_id, finished, place) values (pg_temp.id(2), pg_temp.m(2), true, 3);
insert into public.pace_groups (event_id, name, lead_id, sweep_id) values (pg_temp.id(8), 'A', pg_temp.m(3), pg_temp.m(2));
set local session_replication_role = origin;

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.m(2), 'role', 'authenticated')::text, true);
select throws_ok($$ select public.participation('2001-01-01', '2001-12-31') $$, '42501', null, 'Members can''t run it');

select set_config('request.jwt.claims', json_build_object('sub', pg_temp.m(1), 'role', 'authenticated')::text, true);
select is(jsonb_array_length(pg_temp.ev(1)->'people'), 2, 'Two people were on the team ride');
select is(pg_temp.person(1, 1)->>'confirmed', 'false', 'Going counts, but isn''t confirmed');
select is(pg_temp.person(1, 2), null, 'Saying you couldn''t make it wins over going');
select is(pg_temp.person(1, 3), null, 'Maybe doesn''t count');
select is(pg_temp.person(1, 4)->>'confirmed', 'true', 'Someone an admin added counts as confirmed');
select is(pg_temp.ev(1)->>'day', '2001-03-03', 'It has its date');
select is(pg_temp.ev(1)->>'team', 'true', 'It''s a Team Oregon event');

select is(pg_temp.person(2, 2)->>'racing', 'true', 'A racer is counted as racing');
select is(pg_temp.person(2, 2)->>'podiums', '1', 'Third place is a podium');
select is(pg_temp.person(2, 3), null, 'Considering a race doesn''t count');
select is(pg_temp.person(2, 4)->>'volunteering', 'true', 'A volunteer is counted as volunteering');
select is(pg_temp.ev(2)->>'team', 'false', 'Another club''s race isn''t a Team Oregon event');

select is(jsonb_array_length(pg_temp.ev(3)->'people'), 0, 'Another club''s race nobody went to is listed, with nobody');
select is(jsonb_array_length(pg_temp.ev(4)->'people'), 0, 'A Team Oregon ride nobody went to is listed, with nobody');
select is(pg_temp.ev(5), null, 'Canceled events are left out');
select is(pg_temp.ev(6), null, 'Admins only events are left out');

select is(pg_temp.ev(8), null, 'A ride at a camp isn''t listed by itself');
select is(jsonb_array_length(pg_temp.ev(7)->'people'), 2, 'Everyone at a camp counts once');
select is(pg_temp.person(7, 2)->>'swept', '1', 'Sweeping a camp ride counts');
select is(pg_temp.person(7, 3)->>'led', '1', 'A lead who never replied counts');

select is((select count(*)::int from jsonb_array_elements(public.participation('2001-12-31', '2001-12-31')->'events') e where e->>'id' = pg_temp.id(9)::text), 1, 'Days are Portland''s');
select is((select count(*)::int from jsonb_array_elements(public.participation('2002-01-01', '2002-12-31')->'events') e where e->>'id' = pg_temp.id(9)::text), 0, 'So it isn''t in the next year');
select is((select string_agg(m->>'name', ', ') from jsonb_array_elements(public.participation('2001-01-01', '2002-12-31')->'members') m), 'Ada Admin, Kit Member, Max Member, Zoe Member', 'Everyone who took part is named');
select is(public.participation('2001-01-01', '2002-12-31')->>'teamSize', '4', 'The team is whoever was a member then, or took part');
select is(public.participation('2001-01-01', '2002-12-31')->>'wtfnbSize', '1', 'WTFNB+ members are counted too');

reset role;
set local role anon;
select throws_ok($$ select public.participation('2001-01-01', '2001-12-31') $$, '42501', null, 'Nor can anyone signed out');

select * from finish();
rollback;
