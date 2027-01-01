-- Checks the private calendar feed function (see the calendar_feed migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(10);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('kai@example.com', 'Kai Feed', 'member'),
  ('jo@example.com', 'Jo Other', 'member');

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f2', 'jo@example.com', 'authenticated', 'authenticated');

update public.members set units = 'km' where id = '00000000-0000-0000-0000-0000000000f1';
update public.member_secrets set ical_token = 'kai-test-token' where member_id = '00000000-0000-0000-0000-0000000000f1';
update public.member_secrets set ical_token = 'jo-test-token' where member_id = '00000000-0000-0000-0000-0000000000f2';

-- Only these events, so counts below are exact.
delete from public.events;
insert into public.events (id, type, title, starts_at) values
  ('00000000-0000-0000-0000-00000000e001', 'community', 'Going', now() + interval '1 day'),
  ('00000000-0000-0000-0000-00000000e002', 'community', 'Not going', now() + interval '2 days'),
  ('00000000-0000-0000-0000-00000000e003', 'ride', 'Leading', now() + interval '3 days'),
  ('00000000-0000-0000-0000-00000000e004', 'community', 'Not replied', now() + interval '4 days'),
  ('00000000-0000-0000-0000-00000000e005', 'community', 'Long ago', now() - interval '60 days'),
  ('00000000-0000-0000-0000-00000000e006', 'community', 'Far ahead', now() + interval '13 months');

insert into public.rsvps (event_id, member_id, response) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000f1', 'going'),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000f1', 'not_going');

update public.events set organizer_id = (select id from public.organizers where is_team);
insert into public.pace_groups (event_id, name, lead_id) values
  ('00000000-0000-0000-0000-00000000e003', 'A', '00000000-0000-0000-0000-0000000000f1');
insert into public.event_options (event_id, name, event_day) values ('00000000-0000-0000-0000-00000000e001', 'Criterium', '2027-01-10');

-- Calendar apps ask without signing in.
set local role anon;

select is(public.calendar_feed('no-such-token', false), null, 'An unknown token gets nothing');

select is(public.calendar_feed('kai-test-token', false)->>'units', 'km', 'The feed uses the member''s units');

select is(
  jsonb_array_length(public.calendar_feed('kai-test-token', false)->'events'), 4,
  'All club events: 30 days back to 12 months ahead'
);

select is(
  (select array_agg(e->>'title' order by e->>'title')
   from jsonb_array_elements(public.calendar_feed('kai-test-token', true)->'events') e),
  array['Going', 'Leading'],
  'Only my events: replies and pace groups led, not "not going" or unreplied'
);

select is(
  jsonb_array_length(public.calendar_feed('jo-test-token', true)->'events'), 0,
  'Another member''s "only mine" feed doesn''t include Kai''s events'
);

select is(
  public.calendar_feed('kai-test-token', true)->'events'->0->'options'->0->>'event_day', '2027-01-10',
  'A category says which day it is on'
);

select throws_ok(
  $$ select ical_token from public.member_secrets $$,
  '42501', null,
  'Signed-out visitors still can''t read tokens directly'
);

reset role;

-- A reset token stops the old address working.
update public.member_secrets set ical_token = 'kai-new-token' where member_id = '00000000-0000-0000-0000-0000000000f1';
set local role anon;
select is(public.calendar_feed('kai-test-token', false), null, 'An old token stops working after a reset');
select isnt(public.calendar_feed('kai-new-token', false), null, 'The new token works');
reset role;

-- A removed member's feed stops working.
update public.members set removed_at = now() where id = '00000000-0000-0000-0000-0000000000f1';
set local role anon;
select is(public.calendar_feed('kai-new-token', false), null, 'A removed member''s feed stops working');
reset role;

select * from finish();
rollback;
