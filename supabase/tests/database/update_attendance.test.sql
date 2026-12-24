-- Saying whether you made it, after an event
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(15);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role)
select 'p' || n || '@example.com', 'Person ' || n, 'member' from generate_series(1, 2) n;
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-0000000000e' || n)::uuid, 'p' || n || '@example.com', 'authenticated', 'authenticated' from generate_series(1, 2) n;
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.ev(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000001a' || n)::uuid $$;

insert into public.events (id, type, title, starts_at, ends_at, audience, canceled_at)
select pg_temp.ev(n), 'off_bike', 'Event ' || n, now() + s, now() + s + interval '1 hour', a, c
from (values (1, interval '-1 day', 'team', null::timestamptz), (2, '-60 days', 'team', null), (3, '1 day', 'team', null),
  (4, '-1 day', 'admins', null), (5, '-1 day', 'team', now())) v (n, s, a, c);
insert into public.rsvps (event_id, member_id, response)
select pg_temp.ev(n), '00000000-0000-0000-0000-0000000000e1', 'going' from generate_series(1, 2) n;

set local role authenticated;
select pg_temp.become(1);
select save_feedback(pg_temp.ev(1), true, 5);
select throws_ok('select set_attendance(pg_temp.ev(1), false)', 'P0001', 'You rated this event, so you were there.', 'Rating an event says you were there');
select throws_ok('select save_feedback(pg_temp.ev(1), false)', 'P0001', 'You rated this event, so you were there.', 'However it''s sent');
select is((select stars::int from public.event_ratings), 5, 'And the rating stays');
select save_feedback(pg_temp.ev(1), true);
select lives_ok('select set_attendance(pg_temp.ev(1), false)', 'Someone who hasn''t rated can say they couldn''t make it after all');
select throws_ok('select set_attendance(pg_temp.ev(2), false)', 'P0001', 'This can only be changed for 14 days after an event.', 'It locks after 14 days');
select throws_ok('select set_attendance(pg_temp.ev(3), false)', 'P0001', 'This event isn''t over yet. Change your reply instead.', 'But not before it''s over');
select throws_ok('select set_attendance(pg_temp.ev(4), true)', 'P0001', 'This event no longer exists.', 'Admins only events stay hidden');
select throws_ok('select set_attendance(pg_temp.ev(5), true)', 'P0001', 'This event was canceled.', 'Not when it was canceled');

select pg_temp.become(2);
select set_attendance(pg_temp.ev(1), false);
select results_eq('select * from event_absent(pg_temp.ev(1))', $$ values ('00000000-0000-0000-0000-0000000000e1'::uuid) $$,
  'Members see who had replied but couldn''t make it');
select is_empty('select 1 from public.attendance where member_id <> auth.uid()', 'But not everyone''s answers');
select is_empty('select * from event_absent(pg_temp.ev(4))', 'Nothing about admins only events');

select pg_temp.become(1);
select set_attendance(pg_temp.ev(1), true);
select is_empty('select * from event_absent(pg_temp.ev(1))', 'Changing it back puts them on the list again');
select pg_temp.become(2);
select set_attendance(pg_temp.ev(1), true);
select pg_temp.become(1);
select results_eq('select * from event_came_too(pg_temp.ev(1))', $$ values ('00000000-0000-0000-0000-0000000000e2'::uuid) $$,
  'Someone who came without replying is added, but not someone who had said they''d come');
select is_empty('select * from event_came_too(pg_temp.ev(4))', 'Nothing about admins only events here either');
reset role;
set local role anon;
select throws_ok('select set_attendance(pg_temp.ev(1), true)', '42501', null, 'Only for signed-in members');

select * from finish();
rollback;
