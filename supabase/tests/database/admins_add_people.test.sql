-- Admins adding people who came to a past event
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(14);

-- Made-up people (never real members). Person 1 is an admin, person 4 is WTFNB+.
insert into public.invites (email, full_name, role)
select 'p' || n || '@example.com', 'Person ' || n, case when n = 1 then 'admin' else 'member' end from generate_series(1, 4) n;
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-0000000000e' || n)::uuid, 'p' || n || '@example.com', 'authenticated', 'authenticated' from generate_series(1, 4) n;
create function pg_temp.who(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000e' || n)::uuid $$;
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.ev(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000001a' || n)::uuid $$;
update public.members set wtfnb = true where id = pg_temp.who(4);

insert into public.events (id, type, title, starts_at, ends_at, audience, canceled_at, wtfnb_only)
select pg_temp.ev(n), 'off_bike', 'Event ' || n, now() + s, now() + s + interval '1 hour', a, c, w
from (values (1, interval '-1 day', 'team', null::timestamptz, false), (2, '-60 days', 'team', null, false), (3, '1 day', 'team', null, false),
  (4, '-1 day', 'admins', null, false), (5, '-1 day', 'team', now(), false), (6, '-1 day', 'team', null, true)) v (n, s, a, c, w);

set local role authenticated;
select pg_temp.become(2);
select throws_ok('select admin_update_attendance(pg_temp.ev(1), array[pg_temp.who(3)], ''{}'')', '42501', 'Only admins and event managers can do this.', 'Members can''t add others');
select set_attendance(pg_temp.ev(1), false);

select pg_temp.become(1);
select admin_update_attendance(pg_temp.ev(1), array[pg_temp.who(2), pg_temp.who(3)], '{}');
select results_eq('select * from event_came_too(pg_temp.ev(1))', 'select pg_temp.who(3)', 'Someone an admin adds is on the list, but not someone who said they weren''t there');
select is((select added_by from public.attendance where event_id = pg_temp.ev(1) and member_id = pg_temp.who(3)), auth.uid(), 'It says which admin');
select lives_ok('select admin_update_attendance(pg_temp.ev(2), array[pg_temp.who(3)], ''{}'')', 'It works long after the event');
select admin_update_attendance(pg_temp.ev(2), '{}', array[pg_temp.who(3)]);
select is_empty('select 1 from public.attendance where event_id = pg_temp.ev(2)', 'And can be taken back');
select throws_ok('select admin_update_attendance(pg_temp.ev(3), array[pg_temp.who(3)], ''{}'')', 'P0001', 'You can add people once the event is over.', 'Not before it''s over');
select throws_ok('select admin_update_attendance(pg_temp.ev(5), array[pg_temp.who(3)], ''{}'')', 'P0001', 'This event was canceled.', 'Not when it was canceled');
select throws_like('select admin_update_attendance(pg_temp.ev(4), array[pg_temp.who(3)], ''{}'')', 'Someone you chose%', 'Only admins on an admins only event');
select throws_like('select admin_update_attendance(pg_temp.ev(6), array[pg_temp.who(3)], ''{}'')', 'Someone you chose%', 'Only WTFNB+ members on a WTFNB+ event');
select lives_ok('select admin_update_attendance(pg_temp.ev(6), array[pg_temp.who(4)], ''{}'')', 'Who can be added there');

select pg_temp.become(3);
select set_attendance(pg_temp.ev(1), true);
select is((select added_by from public.attendance where event_id = pg_temp.ev(1)), null, 'Once they answer themselves, it''s their answer');
select pg_temp.become(1);
select admin_update_attendance(pg_temp.ev(1), '{}', array[pg_temp.who(2), pg_temp.who(3)]);
select is((select count(*)::int from public.attendance where event_id = pg_temp.ev(1)), 2, 'Which admins can''t take away');

select pg_temp.become(4);
select lives_ok('select set_attendance(pg_temp.ev(6), false)', 'Someone added by mistake can say they weren''t there');
reset role;
set local role anon;
select throws_ok('select admin_update_attendance(pg_temp.ev(1), ''{}'', ''{}'')', '42501', null, 'Only for signed-in people');

select * from finish();
rollback;
