-- Races from WSBA, and who sees them (see the wsba_races migration)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(30);

select set_config('app.obra_sync', 'on', true);
delete from public.events where source = 'wsba';
select set_config('app.obra_sync', 'off', true);
delete from public.wsba_skipped;

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin'), ('kai@example.com', 'Kai Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'kai@example.com', 'authenticated', 'authenticated');
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.d(n int) returns text language sql as $$ select ((now() at time zone 'America/Los_Angeles')::date + n)::text $$;
create function pg_temp.item(key text, title text, days int, series text default null) returns jsonb language sql as
$$ select jsonb_build_object('key', key, 'series', series, 'rule', case when series is not null then 'FREQ=WEEKLY;BYDAY=TH' end, 'title', title,
     'start_date', pg_temp.d(days), 'end_date', pg_temp.d(days), 'location', null, 'discipline', 'XC', 'website', null) $$;
create function pg_temp.ev(k text) returns public.events language sql as $$ select e from public.events e where wsba_key = k $$;
create function pg_temp.hidden() returns text language sql as
$$ select coalesce(string_agg(e.wsba_key || ' ' || h.how, ', ' order by e.wsba_key), '') from public.my_hidden_events() h join public.events e on e.id = h.event_id where e.source = 'wsba' $$;
create function pg_temp.feed() returns bigint language sql security definer as
$$ select count(*) from public.member_secrets s, jsonb_array_elements(public.calendar_feed(s.ical_token, false) -> 'events') e
   where s.member_id = '00000000-0000-0000-0000-0000000000e2' and e ->> 'title' like 'Wa %' $$;

set local role authenticated;
select pg_temp.become(2);
select throws_ok($$ select public.wsba_sync('[]', 'admin') $$, 'P0001', 'Only admins can sync with WSBA.', 'A member cannot sync');
select throws_ok($$ select public.admin_drop_wsba_copy(gen_random_uuid(), gen_random_uuid()) $$, 'P0001', 'Only admins can change events.', 'Nor remove a copy');
select is_empty($$ select * from public.wsba_skipped $$, 'Nor see what was left out');

select pg_temp.become(1);
select is(public.wsba_sync(jsonb_build_array(pg_temp.item('a', 'Wa One', 20), pg_temp.item('s/1', 'Wa Weekly', 10, 's'), pg_temp.item('s/2', 'Wa Weekly', 17, 's')), 'admin'),
  '{"added": 3, "updated": 0, "flagged": 0}'::jsonb, 'Races are added');
select is((pg_temp.ev('a')).times_tbd, true, 'with their time still to be decided');
select is((select name from public.disciplines where id = (pg_temp.ev('a')).subdiscipline_id), 'XC', 'and their discipline');
select ok((pg_temp.ev('s/1')).series_id = (pg_temp.ev('s/2')).series_id, 'Dates of a weekly race are one series');
select is((pg_temp.ev('a')).series_id, null, 'and others are not');

-- Kai sees them only when switched on, or when part of one
select pg_temp.become(2);
select is(pg_temp.hidden(), 'a wsba, s/1 wsba, s/2 wsba', 'Off at first');
select is(pg_temp.feed(), 0::bigint, 'in calendar apps too');
insert into public.rsvps (event_id, member_id, response, racing) values ((pg_temp.ev('a')).id, '00000000-0000-0000-0000-0000000000e2', 'considering', true);
select is(pg_temp.hidden(), 's/1 wsba, s/2 wsba', 'One they replied to always shows');
select is(pg_temp.feed(), 1::bigint, 'in calendar apps too');
insert into public.wsba_viewers default values;
select is(pg_temp.hidden(), '', 'Switched on, all of them show');
select is(pg_temp.feed(), 3::bigint, 'in calendar apps too');
select hide_event((pg_temp.ev('s/1')).id, true);
select is(pg_temp.hidden(), 's/1 series, s/2 series', 'A weekly one can still be hidden by itself');
delete from public.wsba_viewers;
select is(pg_temp.hidden(), 's/1 series, s/2 series', 'and says so even with the rest off');
select throws_ok($$ insert into public.wsba_viewers (member_id) values ('00000000-0000-0000-0000-0000000000e1') $$, '42501', null, 'Nobody can switch it for someone else');

-- Changes at WSBA's end
select pg_temp.become(1);
select is_empty($$ select * from public.wsba_viewers $$, 'Each choice is private, even from admins');
update public.events set title = 'Wa One, renamed' where wsba_key = 'a';
select is(public.wsba_sync(jsonb_build_array(pg_temp.item('a', 'Wa First', 21), pg_temp.item('s/1', 'Wa Weekly', 10, 's')), 'admin'),
  '{"added": 0, "updated": 1, "flagged": 1}'::jsonb, 'A moved race is updated and a missing one flagged');
select is((pg_temp.ev('a')).title, 'Wa One, renamed', 'What an admin changed stays');
select is(((pg_temp.ev('a')).starts_at at time zone 'America/Los_Angeles')::date::text, pg_temp.d(21), 'and the rest follows WSBA');
select admin_reset_obra((pg_temp.ev('a')).id, 'title');
select is((pg_temp.ev('a')).title, 'Wa First', 'An admin can go back to WSBA''s name');

-- The same race, already here
insert into public.events (id, type, title, starts_at) values ('00000000-0000-0000-0000-0000000002c1', 'race', 'Wa First Classic', now() + interval '21 days');
select lives_ok($$ select public.admin_drop_wsba_copy((pg_temp.ev('a')).id, '00000000-0000-0000-0000-0000000002c1') $$, 'A copy can go');
select is((select count(*) from public.rsvps where event_id = '00000000-0000-0000-0000-0000000002c1'), 1::bigint, 'Replies move to the one that stays');
select is(public.wsba_sync(jsonb_build_array(pg_temp.item('a', 'Wa First', 21), pg_temp.item('s/1', 'Wa Weekly', 10, 's')), 'admin') ->> 'added', '0', 'and it stays away');
update public.wsba_skipped set brought_back = true where wsba_key = 'a';
select is(public.wsba_sync(jsonb_build_array(pg_temp.item('a', 'Wa First', 21), pg_temp.item('s/1', 'Wa Weekly', 10, 's')), 'admin') ->> 'added', '1', 'until an admin brings it back');
delete from public.events where wsba_key = 'a';
select is((select brought_back from public.wsba_skipped where wsba_key = 'a'), false, 'Deleting it again leaves it out again');
select is((select count(*) from public.obra_sync_runs where source = 'wsba' and ok and ran_at = now()), 4::bigint, 'Each sync is logged as WSBA''s');

-- Reports
reset role;
select set_config('app.obra_sync', 'on', true);
update public.events set starts_at = now() - interval '9 days' where wsba_key in ('s/1', 's/2');
select set_config('app.obra_sync', 'off', true);
insert into public.attendance (event_id, member_id, attended) values ((pg_temp.ev('s/1')).id, '00000000-0000-0000-0000-0000000000e2', true);
set local role authenticated;
select pg_temp.become(1);
create function pg_temp.listed(k text) returns bigint language sql as
$$ select count(*) from jsonb_array_elements(public.participation(pg_temp.d(-12)::date, pg_temp.d(-6)::date) -> 'events') e where e ->> 'id' = (pg_temp.ev(k)).id::text $$;
select is(pg_temp.listed('s/1'), 1::bigint, 'A race someone went to is in the reports');
select is(pg_temp.listed('s/2'), 0::bigint, 'and one nobody went to is not');

select * from finish();
rollback;
