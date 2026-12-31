-- One admin edits an event at a time
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(16);

-- Made-up people (never real members). Persons 1 and 2 are admins.
insert into public.invites (email, full_name, role)
select 'p' || n || '@example.com', 'Person ' || n, case when n < 3 then 'admin' else 'member' end from generate_series(1, 3) n;
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-0000000000e' || n)::uuid, 'p' || n || '@example.com', 'authenticated', 'authenticated' from generate_series(1, 3) n;
create function pg_temp.who(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000e' || n)::uuid $$;
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.ev(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000001a' || n)::uuid $$;
insert into public.events (id, type, title, starts_at, organizer_id, vibe)
values (pg_temp.ev(1), 'ride', 'Ride', now() + interval '1 day', (select id from organizers where is_team), 'social');
insert into public.pace_groups (id, event_id, name, lead_id) values (pg_temp.ev(9), pg_temp.ev(1), 'A', pg_temp.who(3));

set local role authenticated;
select pg_temp.become(1);
select is(start_editing(pg_temp.ev(1)), null, 'The first admin gets to edit');
select is(start_editing(pg_temp.ev(1)), null, 'And keeps it');
select lives_ok('update public.events set title = ''Better ride'' where id = pg_temp.ev(1)', 'They can save');

select pg_temp.become(2);
select is(start_editing(pg_temp.ev(1)), 'Person 1', 'A second admin is told who is editing');
select is(event_editor(pg_temp.ev(1)), 'Person 1', 'And can check again');
select throws_ok('update public.events set title = ''Mine'' where id = pg_temp.ev(1)', 'P0001',
  'Person 1 is editing "Better ride" right now, so nothing was saved. Try again when they''re done.', 'They can''t save');
select throws_like('delete from public.events where id = pg_temp.ev(1)', 'Person 1 is editing%', 'Or delete it');
select throws_like('update public.pace_groups set lead_id = null where id = pg_temp.ev(9)', 'Person 1 is editing%', 'Or change who leads');
select stop_editing(pg_temp.ev(1));
select is(event_editor(pg_temp.ev(1)), 'Person 1', 'Or end someone else''s edit');

select pg_temp.become(3);
select is(event_editor(pg_temp.ev(1)), null, 'Members aren''t told');
select throws_ok('select start_editing(pg_temp.ev(1))', '42501', 'Only admins and event managers can change events.', 'And can''t edit');
select lives_ok('update public.rsvps set response = ''not_going'' where event_id = pg_temp.ev(1) and member_id = auth.uid()', 'But a lead can still step down');

reset role;
update public.event_edits set last_active = now() - interval '6 minutes';
set local role authenticated;
select pg_temp.become(2);
select is(event_editor(pg_temp.ev(1)), null, 'After 5 minutes without activity, it lets go');
select is(start_editing(pg_temp.ev(1)), null, 'And the second admin can edit');
select pg_temp.become(1);
select is(start_editing(pg_temp.ev(1)), 'Person 2', 'Then the first one is told');
select pg_temp.become(2);
select stop_editing(pg_temp.ev(1));
select pg_temp.become(1);
select is(start_editing(pg_temp.ev(1)), null, 'Leaving frees it right away');

select * from finish();
rollback;
