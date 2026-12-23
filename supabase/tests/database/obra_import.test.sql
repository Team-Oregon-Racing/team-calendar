-- Checks the OBRA race import (see the obra_import migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(37);

-- Start from no imported races, whatever is in the local database.
select set_config('app.obra_sync', 'on', true);
delete from public.events where source = 'obra';
select set_config('app.obra_sync', 'off', true);
delete from public.obra_skipped;

insert into public.invites (email, full_name, role) values
  ('ada@example.com', 'Ada Admin', 'admin'),
  ('max@example.com', 'Max Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ada@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b9', 'max@example.com', 'authenticated', 'authenticated');
insert into public.organizers (name, website_domain) values ('Test Promoter', 'www.promoter.example');

-- Dates are next year, so they are always upcoming.
create function pg_temp.d(md text) returns text language sql as
$$ select (extract(year from now())::int + 1)::text || '-' || md $$;
create function pg_temp.years() returns int[] language sql as
$$ select array[extract(year from now())::int, extract(year from now())::int + 1] $$;
create function pg_temp.item(id int, title text, md text, end_md text default null, loc text default 'Bend, OR',
                             disc text default 'Gravel', site text default null) returns jsonb language sql as
$$ select jsonb_build_object('ids', jsonb_build_array(id), 'type', 'race', 'title', title,
     'start_date', pg_temp.d(md), 'end_date', pg_temp.d(coalesce(end_md, md)),
     'location', loc, 'discipline', disc, 'website', site) $$;
create function pg_temp.ev(n int) returns public.events language sql as
$$ select e from public.events e where obra_id = n $$;
create function pg_temp.day(t timestamptz) returns text language sql as
$$ select to_char(t at time zone 'America/Los_Angeles', 'MM-DD HH24:MI') $$;

set local role authenticated;

-- Who may sync
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b9","role":"authenticated"}', true);
select throws_ok($$ select public.obra_sync('[]', '{2027}', 'admin') $$, 'P0001', 'Only admins can sync with OBRA.', 'A member cannot sync');
select throws_ok($$ select public.obra_log_failure('admin', 'x') $$, 'P0001', 'Only admins can sync with OBRA.', 'A member cannot write to the sync log');
select throws_ok($$ select public.obra_apply(gen_random_uuid(), '{}', false) $$, '42501', null, 'The inner function cannot be called directly');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);

-- First import
select is(
  public.obra_sync(jsonb_build_array(
    pg_temp.item(901, 'Gravel One', '05-01', site => 'https://promoter.example/one'),
    pg_temp.item(902, 'Weekend Crit', '06-05', '06-06', 'Portland, OR', 'Criterium'),
    pg_temp.item(903, 'Mystery Race', '07-10', disc => 'Unicycle')
  ), pg_temp.years(), 'admin'),
  '{"added": 3, "updated": 0, "flagged": 0}'::jsonb, 'New races are added');
select is(pg_temp.day((pg_temp.ev(901)).starts_at), '05-01 00:00', 'A race with no time starts at midnight Oregon time');
select is((pg_temp.ev(901)).ends_at, null, 'A one-day race has no end');
select is(pg_temp.day((pg_temp.ev(902)).ends_at), '06-06 23:59', 'A two-day race runs through its last day');
select is((select d.name || '/' || s.name from public.disciplines d, public.disciplines s
           where d.id = (pg_temp.ev(902)).discipline_id and s.id = (pg_temp.ev(902)).subdiscipline_id),
          'Road/Criterium', 'Criterium becomes Road, subtype Criterium');
select is((pg_temp.ev(903)).discipline_id, null, 'An unknown discipline is left empty');
select is((select name from public.organizers where id = (pg_temp.ev(901)).organizer_id), 'Test Promoter', 'The organizer is matched by website');
select is((pg_temp.ev(901)).pinned_fields, '{}'::text[], 'The import itself pins nothing');

-- Same again: nothing to do
select is(
  public.obra_sync(jsonb_build_array(
    pg_temp.item(901, 'Gravel One', '05-01', site => 'https://promoter.example/one'),
    pg_temp.item(902, 'Weekend Crit', '06-05', '06-06', 'Portland, OR', 'Criterium'),
    pg_temp.item(903, 'Mystery Race', '07-10', disc => 'Unicycle')
  ), pg_temp.years(), 'admin'),
  '{"added": 0, "updated": 0, "flagged": 0}'::jsonb, 'Running it twice adds no copies');

-- An admin adds details and renames one
update public.events set title = 'Our Gravel Day', description = 'Carpool at 7',
  starts_at = (pg_temp.d('05-01') || ' 09:30')::timestamp at time zone 'America/Los_Angeles'
where obra_id = 901;
select is((pg_temp.ev(901)).pinned_fields, '{title}'::text[], 'Editing the title pins it; adding a time or description pins nothing');

-- OBRA renames it, moves it, and drops 902
select is(
  public.obra_sync(jsonb_build_array(
    pg_temp.item(901, 'Gravel One Renamed', '05-08', loc => 'Sisters, OR', site => 'https://promoter.example/one'),
    pg_temp.item(903, 'Mystery Race', '07-10', disc => 'Unicycle')
  ), pg_temp.years(), 'admin'),
  '{"added": 0, "updated": 1, "flagged": 1}'::jsonb, 'Changes and missing races are counted');
select is((pg_temp.ev(901)).title, 'Our Gravel Day', 'The admin''s title is kept');
select is((pg_temp.ev(901)).location_name, 'Sisters, OR', 'Fields no admin edited are updated');
select is((pg_temp.ev(901)).description, 'Carpool at 7', 'Club details are never touched');
select is(pg_temp.day((pg_temp.ev(901)).starts_at), '05-08 09:30', 'A moved race keeps the start time an admin added');
select isnt((pg_temp.ev(901)).date_changed_at, null, 'A moved race is marked as date changed');
select is((pg_temp.ev(902)).sync_flag, 'dropped', 'A missing race is flagged, not deleted');

-- Keep it: not flagged again. Back on the list: flag cleared.
update public.events set sync_flag = 'kept' where obra_id = 902;
select is(
  public.obra_sync(jsonb_build_array(pg_temp.item(901, 'Gravel One Renamed', '05-08', loc => 'Sisters, OR'),
    pg_temp.item(903, 'Mystery Race', '07-10')), pg_temp.years(), 'admin')->>'flagged',
  '0', 'A race an admin kept is not flagged again');
select is((pg_temp.ev(903)).discipline_id, (select id from public.disciplines where name = 'Gravel' and parent_id is null), 'A discipline OBRA corrects is filled in');
select is((pg_temp.ev(901)).website_url, null, 'A website OBRA removes is removed');
select lives_ok($$ select public.obra_sync(jsonb_build_array(pg_temp.item(901, 'Gravel One Renamed', '05-08'),
    pg_temp.item(902, 'Weekend Crit', '06-05', '06-06', 'Portland, OR', 'Criterium'),
    pg_temp.item(903, 'Mystery Race', '07-10')), pg_temp.years(), 'admin') $$, 'It syncs again');
select is((pg_temp.ev(902)).sync_flag, null, 'Back on the schedule clears the flag');

-- Reset to OBRA default
select lives_ok($$ select public.admin_reset_obra((pg_temp.ev(901)).id, 'title') $$, 'An admin can reset a field');
select is((pg_temp.ev(901)).title || ' ' || (pg_temp.ev(901)).pinned_fields::text, 'Gravel One Renamed {}', 'Reset puts OBRA''s title back and unpins it');

-- Deleting is remembered
delete from public.events where obra_id = 903;
select is(
  public.obra_sync(jsonb_build_array(pg_temp.item(901, 'Gravel One Renamed', '05-08'),
    pg_temp.item(902, 'Weekend Crit', '06-05', '06-06', 'Portland, OR', 'Criterium'),
    pg_temp.item(903, 'Mystery Race', '07-10')), pg_temp.years(), 'admin')->>'added',
  '0', 'A race an admin deleted does not come back');

-- Linking a hand-entered copy
insert into public.events (id, type, title, starts_at, description) values
  ('00000000-0000-0000-0000-00000000e001', 'race', 'Weekend Criterium',
   (pg_temp.d('06-05') || ' 08:00')::timestamp at time zone 'America/Los_Angeles', 'Team tent by turn 2');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b9","role":"authenticated"}', true);
insert into public.rsvps (event_id, member_id, response, racing)
  values ((pg_temp.ev(902)).id, '00000000-0000-0000-0000-0000000000b9', 'registered', true);
select throws_ok($$ select public.admin_link_obra('00000000-0000-0000-0000-00000000e001', (pg_temp.ev(902)).id) $$,
  'P0001', 'Only admins can change events.', 'A member cannot link events');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);
select lives_ok($$ select public.admin_link_obra('00000000-0000-0000-0000-00000000e001', (pg_temp.ev(902)).id) $$, 'An admin can link a duplicate');
select is((pg_temp.ev(902)).id, '00000000-0000-0000-0000-00000000e001'::uuid, 'The hand-entered event is kept');
select is((pg_temp.ev(902)).description || '|' || (pg_temp.ev(902)).title || '|' || (pg_temp.ev(902)).location_name,
  'Team tent by turn 2|Weekend Criterium|Portland, OR', 'Its details stay and OBRA fills the gaps');
select is((select count(*)::int from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e001'), 1, 'Replies on the copy move over');
select is((select count(*)::int from public.obra_skipped where obra_id = 902), 0, 'The removed copy does not count as deleted by an admin');

-- Most races vanish at once: refuse
select lives_ok($$ select public.obra_sync((select jsonb_agg(pg_temp.item(1000 + n, 'Race ' || n, '08-01')) from generate_series(1, 20) n),
  pg_temp.years(), 'admin') $$, 'Twenty more races are added');
select throws_like($$ select public.obra_sync(jsonb_build_array(pg_temp.item(1001, 'Race 1', '08-01')), pg_temp.years(), 'admin') $$,
  'Only 1 of our 20 upcoming OBRA races%', 'If most races vanish, nothing is changed');

-- The daily job has no member signed in, only the server's own key.
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;
select lives_ok($$ select public.obra_log_failure('daily', 'OBRA did not answer') $$, 'The daily job can record a failure');

reset role;
select * from finish();
rollback;
