-- Checks the "New" marker on Upcoming and Calendar (see the event_news migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(23);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated');

-- "upcoming calendar", for whoever is signed in. now() stands still inside a
-- transaction, so visits and events are moved in time by hand.
create function pg_temp.news() returns text language sql as
$$ select upcoming || ' ' || calendar from public.event_news(now() + interval '60 days') $$;
create function pg_temp.add(title text, starts interval, added interval, by_whom uuid default null, who text default 'team')
returns void language sql security definer as
$$ insert into public.events (type, title, starts_at, created_at, created_by, audience)
   values ('off_bike', title, now() + starts, now() + added, by_whom, who) $$;
create function pg_temp.clear() returns void language sql security definer as
$$ delete from public.events where title like 'News %' $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);

select is(pg_temp.news(), 'false false', 'nothing is new before the first visit');
select public.mark_events_seen('upcoming');
select is(pg_temp.news(), 'false false', 'or right after it');

select pg_temp.add('News soon', '5 days', '1 minute');
select is(pg_temp.news(), 'true true', 'an event added since is new on both');
select pg_temp.add('News soon too', '6 days', '1 minute');
select is(pg_temp.news(), 'true true', 'and so are two');

update public.event_visits set upcoming_at = now() + interval '2 minutes';
select is(pg_temp.news(), 'false true', 'opening Upcoming clears only its own');
update public.event_visits set upcoming_at = now(), calendar_at = now() + interval '2 minutes';
select is(pg_temp.news(), 'true false', 'and opening Calendar only its own');
update public.event_visits set upcoming_at = now() + interval '2 minutes';
select is(pg_temp.news(), 'false false', 'opening both clears both');
select pg_temp.clear();
update public.event_visits set upcoming_at = now(), calendar_at = now();
select pg_temp.add('News far', '90 days', '1 minute');
select is(pg_temp.news(), 'false true', 'an event beyond that list is new on Calendar only');

update public.event_visits set calendar_at = now();
select public.mark_event_opened(id) from public.events where title like 'News %';
select is(pg_temp.news(), 'false false', 'events already opened, such as from a link, are not news');
select pg_temp.clear();
update public.event_visits set new_since = now() - interval '40 days', upcoming_at = now() - interval '30 days', calendar_at = now() - interval '30 days';
-- The sample events on this computer were added lately, so leave those out.
select public.mark_event_opened(id) from public.events;
select pg_temp.add('News stale', '5 days', '-20 days');
select is(pg_temp.news(), 'false false', 'nor are ones added over two weeks ago');
update public.event_visits set new_since = now(), upcoming_at = now(), calendar_at = now();
select pg_temp.clear();
select pg_temp.add('News mine', '5 days', '1 minute', '00000000-0000-0000-0000-0000000000f1');
select pg_temp.add('News past', '-5 days', '1 minute');
select pg_temp.add('News secret', '5 days', '1 minute', null, 'admins');
select is(pg_temp.news(), 'false false', 'my own, past and admins only events are not news');

-- A session: "News kept" was added just before it began, and stays new until it's over.
select pg_temp.clear();
create function pg_temp.fresh() returns int language sql as
$$ select count(*)::int from public.new_events() n join public.events e on e.id = n where e.title = 'News kept' $$;
select pg_temp.add('News kept', '5 days', '-2 hours');
update public.event_visits set new_since = now() - interval '9 hours', last_active_at = now() - interval '3 hours';
select is(pg_temp.fresh(), 1, 'an event added since the last session is new, even before this one is noted');
select public.note_activity();
select is(pg_temp.fresh(), 1, 'and after');
update public.event_visits set last_active_at = now() - interval '50 minutes';
select public.note_activity();
select is(pg_temp.fresh(), 1, 'a short break does not end the session');
update public.event_visits set last_active_at = now() - interval '61 minutes';
select is(pg_temp.fresh(), 0, 'an hour away does');
select public.note_activity();
select is(pg_temp.fresh(), 0, 'and it stays that way');
select is((select new_since from public.event_visits), now() - interval '61 minutes', 'the new session starts where the last one ended');
select pg_temp.add('News secret', '5 days', '1 minute', null, 'admins');

-- Amy
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select is((select count(*)::int from public.event_visits), 0, 'members cannot see each other''s visits');
select public.mark_events_seen('calendar');
select is(pg_temp.news(), 'true true', 'an admin does get news of admins only events');
select throws_ok($$ insert into public.event_visits (member_id) values ('00000000-0000-0000-0000-0000000000f1') $$,
  '42501', null, 'nobody can record a visit for someone else');
select is((select count(*)::int from public.event_visits), 1, 'each member has one row');

reset role;
select is((select count(*)::int from public.event_visits where member_id::text like '00000000-0000-0000-0000-%'), 2, 'one for each');
set local role anon;
select throws_ok($$ select * from public.event_news(now()) $$, '42501', null, 'signed-out visitors get nothing');

reset role;
select * from finish();
rollback;
