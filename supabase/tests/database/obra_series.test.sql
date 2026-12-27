-- Checks recurring OBRA races (see the obra_series migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

insert into public.invites (email, full_name, role) values
  ('ada@example.com', 'Ada Admin', 'admin'),
  ('max@example.com', 'Max Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ada@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b9', 'max@example.com', 'authenticated', 'authenticated');

create function pg_temp.id(n int) returns uuid language sql as
$$ select ('0b7a0000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.series(n int) returns uuid language sql as
$$ select series_id from public.events where id = pg_temp.id(n) $$;

insert into public.events (id, type, title, starts_at, source, obra_id)
select pg_temp.id(n), 'race', 'Test PIR', (current_date + 30 + n * 7)::timestamp at time zone 'America/Los_Angeles', 'obra', 990000 + n
from generate_series(1, 5) n;
insert into public.events (id, type, title, starts_at) values
  (pg_temp.id(6), 'race', 'By hand', now() + interval '30 days');

set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b9","role":"authenticated"}', true);
select throws_ok($$ select admin_group_obra(array[pg_temp.id(1), pg_temp.id(2)], 'FREQ=WEEKLY;BYDAY=MO') $$,
  'P0001', 'Only admins can change events.', 'A member cannot group races');
select throws_ok($$ select admin_ungroup_obra(gen_random_uuid()) $$,
  'P0001', 'Only admins can change events.', 'A member cannot ungroup races');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);
select throws_ok($$ select admin_group_obra(array[pg_temp.id(1)], 'FREQ=WEEKLY;BYDAY=MO') $$,
  'P0001', 'These races have changed. Reload the page and try again.', 'One race is not a series');
select throws_ok($$ select admin_group_obra(array[pg_temp.id(1), pg_temp.id(6)], 'FREQ=WEEKLY;BYDAY=MO') $$,
  'P0001', 'These races have changed. Reload the page and try again.', 'An event entered by hand is left alone');

update public.events set not_a_series = true where id = pg_temp.id(1);
select lives_ok($$ select admin_group_obra(array[pg_temp.id(1), pg_temp.id(2), pg_temp.id(3)], 'FREQ=WEEKLY;BYDAY=MO') $$,
  'An admin groups races');
select ok(pg_temp.series(1) is not null and pg_temp.series(1) = pg_temp.series(3), 'They share a series');
select is(pg_temp.series(4), null, 'Others are not touched');
select is((select not_a_series from public.events where id = pg_temp.id(1)), false, 'An earlier no is forgotten');
select is((select pinned_fields from public.events where id = pg_temp.id(1)), '{}'::text[], 'OBRA still keeps the races up to date');
select throws_ok($$ select admin_group_obra(array[pg_temp.id(3), pg_temp.id(4)], 'FREQ=WEEKLY;BYDAY=MO') $$,
  'P0001', 'These races have changed. Reload the page and try again.', 'A race is in one series at most');

select lives_ok($$ select admin_group_obra(array[pg_temp.id(4)], null, pg_temp.series(1)) $$, 'A new date joins the series');
select is((select end_date from public.event_series where id = pg_temp.series(1)), current_date + 58, 'The series now ends later');
select throws_ok($$ select admin_group_obra(array[pg_temp.id(5)], null, gen_random_uuid()) $$,
  'P0001', 'These races have changed. Reload the page and try again.', 'The series has to exist');

select set_config('test.series', pg_temp.series(1)::text, true);
select lives_ok($$ select admin_ungroup_obra(pg_temp.series(1)) $$, 'An admin ungroups them');
select is((select count(*)::int from public.events where series_id = current_setting('test.series')::uuid), 0, 'The races stand alone again');
select is((select count(*)::int from public.event_series where id = current_setting('test.series')::uuid), 0, 'The empty series is gone');

select * from finish();
rollback;
