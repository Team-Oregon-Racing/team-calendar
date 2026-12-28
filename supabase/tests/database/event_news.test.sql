-- Checks the "New" marker on Upcoming and Calendar (see the event_news migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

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
select is(pg_temp.news(), 'false false', 'opening Upcoming clears both when it listed everything');
select pg_temp.add('News far', '90 days', '1 minute');
select is(pg_temp.news(), 'false true', 'an event beyond that list is new on Calendar only');
update public.event_visits set upcoming_at = now(), calendar_at = now() + interval '2 minutes';
select is(pg_temp.news(), 'false false', 'opening Calendar clears both');

update public.event_visits set calendar_at = now();
select public.mark_event_opened(id) from public.events where title like 'News %';
select is(pg_temp.news(), 'false false', 'events already opened, such as from a link, are not news');
select pg_temp.clear();
update public.event_visits set first_at = now() - interval '40 days', upcoming_at = now() - interval '30 days', calendar_at = now() - interval '30 days';
-- The sample events on this computer were added lately, so leave those out.
select public.mark_event_opened(id) from public.events;
select pg_temp.add('News stale', '5 days', '-20 days');
select is(pg_temp.news(), 'false false', 'nor are ones added over two weeks ago');
update public.event_visits set first_at = now(), upcoming_at = now(), calendar_at = now();
select pg_temp.clear();
select pg_temp.add('News mine', '5 days', '1 minute', '00000000-0000-0000-0000-0000000000f1');
select pg_temp.add('News past', '-5 days', '1 minute');
select pg_temp.add('News secret', '5 days', '1 minute', null, 'admins');
select is(pg_temp.news(), 'false false', 'my own, past and admins only events are not news');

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
