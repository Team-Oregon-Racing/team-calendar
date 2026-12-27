-- After an event: attendance, anonymous ratings, titles and private notes
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(45);

-- Made-up people (never real members): Amy is an admin, Lou leads
insert into public.invites (email, full_name, role) values ('p1@example.com', 'Amy Admin', 'admin');
insert into public.invites (email, full_name, role)
select 'p' || n || '@example.com', 'Person ' || n, 'member' from generate_series(2, 5) n;
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-0000000000e' || n)::uuid, 'p' || n || '@example.com', 'authenticated', 'authenticated' from generate_series(1, 5) n;
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.ev(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000001a' || n)::uuid $$;
create function pg_temp.who(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000e' || n)::uuid $$;

insert into public.events (id, type, title, starts_at, ends_at, organizer_id, canceled_at, audience, wtfnb_only)
select pg_temp.ev(n), t, 'Event ' || n, now() + s, now() + s + interval '2 hours', (select id from organizers where is_team), c, a, w
from (values (1, 'ride', interval '-1 day', null::timestamptz, 'team', false), (2, 'ride', '1 day', null, 'team', false),
  (3, 'ride', '-20 days', null, 'team', false), (4, 'ride', '-1 day', now(), 'team', false),
  (5, 'off_bike', '-1 day', null, 'admins', false), (6, 'off_bike', '-1 day', null, 'team', false),
  (7, 'ride', '-1 day', null, 'team', true)) as v (n, t, s, c, a, w);
insert into public.pace_groups (event_id, name, lead_id) values (pg_temp.ev(1), 'A', pg_temp.who(2));

select is(public.event_end('2027-01-10 08:00+00', null), '2027-01-11 08:00+00'::timestamptz, 'An all-day event ends with the day');
select is(public.event_end('2027-01-10 18:00+00', null), '2027-01-10 22:00+00'::timestamptz, 'With no end, it counts as 4 hours');

set local role authenticated;
select pg_temp.become(3);
select throws_ok('select save_feedback(pg_temp.ev(2), true, 5)', 'P0001', 'You can rate this once it''s over.', 'Not before it''s over');
select throws_ok('select save_feedback(pg_temp.ev(3), true, 5)', 'P0001', 'Ratings close 14 days after an event.', 'Not long after');
select throws_ok('select save_feedback(pg_temp.ev(4), true, 5)', 'P0001', 'This event was canceled.', 'Not when it was canceled');
select throws_ok('select save_feedback(pg_temp.ev(5), true, 5)', 'P0001', 'This event no longer exists.', 'Admins only events stay hidden');
select throws_ok('select save_feedback(pg_temp.ev(7), true, 5)', 'P0001', 'This event was WTFNB+ only.', 'WTFNB+ only events are rated by WTFNB+ members');
select throws_ok('select save_feedback(pg_temp.ev(1), true, 6)', '23514', null, 'Five stars at most');
select throws_ok($$ select save_feedback(pg_temp.ev(1), true, 5, null, '', jsonb_build_array(jsonb_build_object('id', pg_temp.who(4), 'stars', 5))) $$,
  'P0001', 'You can only rate people who led or swept this event.', 'Only its leads and sweeps can be rated');

create function pg_temp.rate(event_stars int, lead_stars int, praise text default '["together"]') returns void language sql as
$$ select save_feedback(pg_temp.ev(1), true, event_stars, 2, 'From ' || right(auth.uid()::text, 1),
  jsonb_build_array(jsonb_build_object('id', pg_temp.who(2), 'stars', lead_stars, 'praise', praise::jsonb, 'comment', 'Lead note ' || right(auth.uid()::text, 1)))) $$;
select throws_ok($$ select pg_temp.rate(5, 5, '["bossy"]') $$, '23514', null, 'Only known praise is allowed');
select lives_ok('select pg_temp.rate(4, 5)', 'A member can rate the event and its lead');
select lives_ok('select pg_temp.rate(5, 5)', 'And change their mind');
select is((select stars from public.event_ratings), 5, 'They see their own rating');
select pg_temp.become(4);
select pg_temp.rate(4, 5);
select is((select count(*)::int from public.event_ratings), 1, 'But not anyone else''s');
select throws_ok($$ insert into public.event_ratings (event_id, member_id, stars) values (pg_temp.ev(6), auth.uid(), 5) $$, '42501', null, 'Ratings only go in through the checks');
select is((select ratings || ':' || coalesce(stars::text, 'hidden') from event_rating(pg_temp.ev(1))), '2:hidden', 'Two ratings aren''t enough to show');
select is_empty('select * from lead_titles(array[pg_temp.who(2)])', 'Nor for a title');

select pg_temp.become(2);
select is(lead_rating(auth.uid()), '{"ready": false}'::jsonb, 'The lead waits for a third person');
select throws_ok('select pg_temp.rate(5, 5)', 'P0001', 'You can''t rate yourself.', 'Nobody rates themselves');

select pg_temp.become(1);
select is_empty('select 1 from public.event_ratings', 'Admins can not read who rated');
select is_empty('select 1 from public.lead_ratings', 'Not for leads either');
select is((select stars from event_rating(pg_temp.ev(1))), 4.5, 'But they see the average');
select is((select count(*)::int from event_comments(pg_temp.ev(1))), 2, 'And the comments');
select pg_temp.rate(3, 4);

select pg_temp.become(5);
select is((select stars || '/' || spice from event_rating(pg_temp.ev(1))), '4.0/2.0', 'Three ratings show to everyone');
select is_empty('select * from event_comments(pg_temp.ev(1))', 'Comments are for admins');
select is(lead_rating(pg_temp.who(2)), null, 'Members can not see a lead''s rating');
select results_eq('select praise, votes from lead_titles(array[pg_temp.who(2)])', $$ values ('together'::text, 3) $$, 'But they see an earned title');
reset role;
set local session_replication_role = replica;
update public.events set audience = 'admins' where id = pg_temp.ev(1);
set local role authenticated;
select is_empty('select * from lead_titles(array[pg_temp.who(2)])', 'But not for an Admins only event');
reset role;
update public.events set audience = 'team' where id = pg_temp.ev(1);
set local session_replication_role = origin;
set local role authenticated;

-- Only one person holds a title at a time
create function pg_temp.holder() returns text language sql as
$$ select string_agg(right(member_id::text, 1), ',') from lead_titles(array[pg_temp.who(2), pg_temp.who(5)]) where praise = 'together' $$;
reset role;
set local session_replication_role = replica;
insert into public.pace_groups (event_id, name, lead_id) values (pg_temp.ev(6), 'A', pg_temp.who(5));
insert into public.lead_ratings (event_id, member_id, rated_id, stars, praise) select pg_temp.ev(6), pg_temp.who(n), pg_temp.who(5), 5, '{together}' from generate_series(1, 4) n;
set local role authenticated;
select is(pg_temp.holder(), '5', 'Whoever the most people praise takes it over');
reset role;
delete from public.lead_ratings where rated_id = pg_temp.who(5) and member_id = pg_temp.who(4);
set local role authenticated;
select is(pg_temp.holder(), '5', 'A tie goes to the better average');
reset role;
update public.lead_ratings set stars = 4 where rated_id = pg_temp.who(5);
set local role authenticated;
select is(pg_temp.holder(), '2', 'But nobody under 4.5 stars can hold it');
reset role;
update public.lead_ratings set stars = 5 where rated_id = pg_temp.who(5);
update public.members set removed_at = now() where id = pg_temp.who(5);
set local role authenticated;
select pg_temp.become(1);
select is(pg_temp.holder(), '2', 'Nor can someone who has left');
reset role;
update public.members set removed_at = null where id = pg_temp.who(5);
delete from public.lead_ratings where rated_id = pg_temp.who(5);
delete from public.pace_groups where event_id = pg_temp.ev(6);
set local session_replication_role = origin;
set local role authenticated;

select pg_temp.become(2);
select is((lead_rating(auth.uid())->>'stars')::numeric, 4.7, 'The lead now sees their average');
select is(jsonb_array_length(lead_rating(auth.uid())->'comments'), 3, 'And the comments, without names');

-- Not there
select pg_temp.become(3);
select save_feedback(pg_temp.ev(6), false, 5);
select is((select count(*)::int from public.event_ratings where event_id = pg_temp.ev(6)), 0, 'Someone who wasn''t there leaves no rating');
select is((select attended from public.attendance where event_id = pg_temp.ev(6)), false, 'Only that they weren''t');
select save_feedback(pg_temp.ev(6), true, 5, 3);
select is((select spice from public.event_ratings where event_id = pg_temp.ev(6)), null, 'Only rides and runs are spicy');

-- Private notes
insert into public.event_notes (event_id, note) values (pg_temp.ev(1), 'Bring more snacks');
select pg_temp.become(1);
select is_empty('select 1 from public.event_notes', 'Not even an admin can read a private note');
select throws_ok($$ insert into public.event_notes (event_id, member_id, note) values (pg_temp.ev(1), pg_temp.who(3), 'x') $$, '42501', null, 'Or write one for someone else');
select is((select count(*)::int from public.attendance where event_id = pg_temp.ev(1)), 3, 'Admins can see who was there');

-- Strava links
select pg_temp.become(3);
select lives_ok($$ insert into public.activity_links (event_id, url) values (pg_temp.ev(1), 'https://www.strava.com/activities/123') $$, 'A member can link their activity');
select throws_ok($$ insert into public.activity_links (event_id, url) values (pg_temp.ev(6), 'https://example.com/activities/123') $$, '23514', null, 'Only on Strava');
select is((select count(*)::int from public.activity_links), 1, 'They see it');
select pg_temp.become(1);
select is_empty('select 1 from public.activity_links', 'Not even an admin can see someone else''s');
select throws_ok($$ insert into public.activity_links (event_id, member_id, url) values (pg_temp.ev(1), pg_temp.who(4), 'https://www.strava.com/activities/5') $$, '42501', null, 'Or add one for them');

select * from finish();
rollback;
