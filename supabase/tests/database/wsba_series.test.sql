-- Recurring WSBA races (see the wsba_series migration)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

insert into public.invites (email, full_name, role) values ('ada@example.com', 'Ada Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ada@example.com', 'authenticated', 'authenticated');
create function pg_temp.id(n int) returns uuid language sql as
$$ select ('0b7a0000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.series(n int) returns uuid language sql as
$$ select series_id from public.events where id = pg_temp.id(n) $$;

insert into public.events (id, type, title, starts_at, source, wsba_key)
select pg_temp.id(n), 'race', 'Test MTB', (current_date + 30 + n * 9)::timestamp at time zone 'America/Los_Angeles', 'wsba', 'test-' || n
from generate_series(1, 4) n;
insert into public.events (id, type, title, starts_at, source, obra_id)
values (pg_temp.id(5), 'race', 'Test MTB', now() + interval '40 days', 'obra', 990005);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a9","role":"authenticated"}', true);
select throws_ok($$ select admin_group_obra(array[pg_temp.id(1), pg_temp.id(5)], '') $$,
  'P0001', 'These races have changed. Reload the page and try again.', 'WSBA and OBRA races do not mix');
select lives_ok($$ select admin_group_obra(array[pg_temp.id(1), pg_temp.id(2), pg_temp.id(3)], '') $$, 'An admin groups WSBA races');
select ok(pg_temp.series(1) is not null and pg_temp.series(1) = pg_temp.series(3), 'They share a series');
select is((select rrule from public.event_series where id = pg_temp.series(1)), null, 'whose dates need no pattern');
select throws_ok($$ select admin_group_obra(array[pg_temp.id(5)], null, pg_temp.series(1)) $$,
  'P0001', 'These races have changed. Reload the page and try again.', 'An OBRA race cannot join it');
select lives_ok($$ select admin_group_obra(array[pg_temp.id(4)], null, pg_temp.series(1)) $$, 'A new WSBA date can');
select lives_ok($$ select admin_ungroup_obra(pg_temp.series(1)) $$, 'An admin ungroups them');
select is((select count(*)::int from public.events where series_id is not null and wsba_key like 'test-%'), 0, 'They stand alone again');
select * from finish();
rollback;
