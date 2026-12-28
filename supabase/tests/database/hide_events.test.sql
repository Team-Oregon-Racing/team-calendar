-- Hiding events a member isn't interested in (see the hide_events migration)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(20);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'), ('kai@example.com', 'Kai Member', 'member'), ('lou@example.com', 'Lou Member', 'member');
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-0000000000e' || n)::uuid, e, 'authenticated', 'authenticated'
from (values (1, 'amy@example.com'), (2, 'kai@example.com'), (3, 'lou@example.com')) v (n, e);
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.ev(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000002a' || n)::uuid $$;

insert into public.event_series (id, start_date, end_date, local_start_time)
values ('00000000-0000-0000-0000-0000000002b1', current_date, current_date + 60, '18:00');
insert into public.events (id, type, title, starts_at, ends_at, organizer_id, audience, series_id)
select pg_temp.ev(n), t, 'Hide ' || n, now() + s, now() + s + interval '2 hours', (select id from organizers where is_team), a, r
from (values (1, 'off_bike', interval '2 days', 'team', null::uuid),
  (2, 'ride', '3 days', 'team', '00000000-0000-0000-0000-0000000002b1'), (3, 'ride', '10 days', 'team', '00000000-0000-0000-0000-0000000002b1'),
  (4, 'camp', '20 days', 'team', null), (6, 'off_bike', '5 days', 'admins', null)) v (n, t, s, a, r);
update public.events set ends_at = starts_at + interval '2 days' where id = pg_temp.ev(4);
insert into public.events (id, type, title, starts_at, organizer_id, audience, camp_id)
select pg_temp.ev(5), 'off_bike', 'Hide 5', starts_at + interval '3 hours', organizer_id, 'team', id from public.events where id = pg_temp.ev(4);

create function pg_temp.hidden() returns text language sql as
$$ select coalesce(string_agg(right(event_id::text, 1) || ' ' || how, ', ' order by event_id), '') from public.my_hidden_events() where how <> 'wsba' $$;
create function pg_temp.feed(mine boolean) returns text language sql security definer as
$$ select coalesce(string_agg(right(e ->> 'id', 1), '' order by e ->> 'id'), '')
   from public.member_secrets s, jsonb_array_elements(public.calendar_feed(s.ical_token, mine) -> 'events') e
   where s.member_id = '00000000-0000-0000-0000-0000000000e2' and e ->> 'title' like 'Hide %' $$;

set local role authenticated;
select pg_temp.become(2);
select is(pg_temp.hidden(), '', 'Nothing is hidden at first');
select is(pg_temp.feed(false), '12345', 'and the calendar feed has everything');
select lives_ok('select hide_event(pg_temp.ev(1))', 'A member can hide an event');
select lives_ok('select hide_event(pg_temp.ev(1))', 'Hiding it twice is fine');
select is(pg_temp.hidden(), '1 event', 'Only that one is hidden');
select hide_event(pg_temp.ev(2));
select is(pg_temp.hidden(), '1 event, 2 event', 'One date of a series can be hidden alone');
select unhide_event(pg_temp.ev(2));
select hide_event(pg_temp.ev(2), true);
select is(pg_temp.hidden(), '1 event, 2 series, 3 series', 'Or every date');
select hide_event(pg_temp.ev(4));
select is(pg_temp.hidden(), '1 event, 2 series, 3 series, 4 event, 5 camp', 'Hiding a camp hides its schedule');
select is(pg_temp.feed(false), '', 'Hidden events leave the calendar feed');
select throws_ok('select hide_event(pg_temp.ev(6))', 'P0001', 'This event no longer exists.', 'Admins only events stay a secret');

insert into public.rsvps (event_id, member_id, response) values (pg_temp.ev(3), auth.uid(), 'going'), (pg_temp.ev(4), auth.uid(), 'maybe');
select is(pg_temp.hidden(), '1 event, 2 series', 'Events you said yes to are never hidden, nor their camp''s schedule');
select is(pg_temp.feed(true), '34', 'and they''re in your own feed');
update public.rsvps set response = 'not_going' where event_id = pg_temp.ev(3);
select is(pg_temp.hidden(), '1 event, 2 series, 3 series', 'Not going doesn''t count as yes');

select pg_temp.become(3);
select is(pg_temp.hidden(), '', 'What someone hid is only hidden for them');
select is((select count(*)::int from public.hidden_events), 0, 'and nobody else can see it');
select is((select count(*)::int from public.hidden_from('00000000-0000-0000-0000-0000000000e2')where how <> 'wsba'), 0, 'not even by asking for them');
select throws_ok($$ insert into public.hidden_events (member_id, event_id) values ('00000000-0000-0000-0000-0000000000e2', pg_temp.ev(1)) $$,
  '42501', null, 'or hide things for them');
select pg_temp.become(1);
select is((select count(*)::int from public.hidden_events), 0, 'Admins can''t see it either');

select pg_temp.become(2);
select unhide_event(pg_temp.ev(3));
select is(pg_temp.hidden(), '1 event', 'Showing one date again shows the whole series');
select unhide_event(pg_temp.ev(1));
select is(pg_temp.hidden(), '', 'and everything can come back');

select * from finish();
rollback;
