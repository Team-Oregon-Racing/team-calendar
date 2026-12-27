-- Featured and popular events (see the highlights migration)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

-- Sample replies would count too; this is all undone at the end.
delete from public.rsvps;

-- Made-up people (never real members)
insert into public.invites (email, full_name, role)
select 'high' || n || '@example.com', 'High ' || n, case n when 1 then 'admin' else 'member' end from generate_series(1, 6) n;
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-0000000003a' || n)::uuid, 'high' || n || '@example.com', 'authenticated', 'authenticated' from generate_series(1, 6) n;
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000003a' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.ev(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000003b' || n)::uuid $$;

-- Event n, how many go, and when.
create temp table wanted (n int, going int, starts interval, who text);
insert into wanted values (1, 6, '9 days', 'team'), (2, 5, '8 days', 'team'), (3, 4, '7 days', 'team'), (4, 4, '6 days', 'team'),
  (5, 3, '5 days', 'team'), (6, 6, '70 days', 'team'), (7, 6, '4 days', 'admins');
insert into public.events (id, type, title, starts_at, audience, organizer_id)
select pg_temp.ev(n), 'off_bike', 'High ' || n, now() + starts, 'team', (select id from organizers where is_team) from wanted;
insert into public.rsvps (event_id, member_id, response)
select pg_temp.ev(w.n), ('00000000-0000-0000-0000-0000000003a' || p)::uuid, 'going' from wanted w, generate_series(1, w.going) p;
-- Members can't reply to Admins only events, so that comes after.
update public.events set audience = 'admins' where id = pg_temp.ev(7);
create function pg_temp.popular() returns text language sql as
$$ select coalesce(string_agg(right(p::text, 1), '' order by p), '') from public.popular_events() p $$;
grant select on wanted to authenticated;

set local role authenticated;
select pg_temp.become(2);
select is(pg_temp.popular(), '124', 'The three with the most going soon, sooner first when tied');
select is((select featured from events where id = pg_temp.ev(1)), false, 'Nothing is featured to begin with');
update public.events set featured = true where id = pg_temp.ev(1);
select is((select featured from events where id = pg_temp.ev(1)), false, 'A member can''t feature an event');

select pg_temp.become(1);
select is(pg_temp.popular(), '124', 'Admins see the same three, without Admins only events');
update public.events set featured = true where id = pg_temp.ev(1);
select is((select featured from events where id = pg_temp.ev(1)), true, 'An admin can');
update public.events set canceled_at = now() where id = pg_temp.ev(1);
select is(pg_temp.popular(), '234', 'A canceled event isn''t popular any more');

select pg_temp.become(2);
update public.rsvps set response = 'maybe' where event_id = pg_temp.ev(4) and member_id = auth.uid();
select is(pg_temp.popular(), '23', 'Only people going count, and three isn''t enough');

reset role;
select is(has_function_privilege('anon', 'public.popular_events()', 'execute'), false, 'Nobody signed out can ask');
select pg_temp.become(1);
set local role authenticated;
update public.events set featured = false where id = pg_temp.ev(1);
select is((select featured from events where id = pg_temp.ev(1)), false, 'And it can be undone');

select * from finish();
rollback;
