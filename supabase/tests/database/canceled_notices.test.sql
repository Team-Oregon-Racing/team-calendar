-- A message at the top of the app when an event the member is part of is canceled
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(11);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'), ('bo@example.com', 'Bo Member', 'member'), ('cy@example.com', 'Cy Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'bo@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e3', 'cy@example.com', 'authenticated', 'authenticated');
create function pg_temp.become(n text) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000' || n || '","role":"authenticated"}', true) $$;

insert into public.events (id, type, title, starts_at, organizer_id, audience)
select ('00000000-0000-0000-0000-0000000001c' || n)::uuid, 'ride', 'Ride ' || n, now() + n * interval '1 day',
  (select id from organizers where is_team), 'team' from generate_series(1, 2) n;
insert into public.rsvps (event_id, member_id, response) values
  ('00000000-0000-0000-0000-0000000001c1', '00000000-0000-0000-0000-0000000000e1', 'going'),
  ('00000000-0000-0000-0000-0000000001c1', '00000000-0000-0000-0000-0000000000e2', 'going'),
  ('00000000-0000-0000-0000-0000000001c2', '00000000-0000-0000-0000-0000000000e2', 'maybe'),
  ('00000000-0000-0000-0000-0000000001c1', '00000000-0000-0000-0000-0000000000e3', 'not_going');

set local role authenticated;
select pg_temp.become('e2');
select is_empty('select 1 from public.my_canceled_notices()', 'Nothing while the events are on');

select pg_temp.become('e1');
update public.events set canceled_at = now() where title in ('Ride 1', 'Ride 2');
select is_empty('select 1 from public.my_canceled_notices()', 'Whoever canceled it is not told');
select pg_temp.become('e2');
select results_eq('select title from public.my_canceled_notices()', $$ values ('Ride 1'), ('Ride 2') $$, 'Someone going and someone who said maybe is told');
select pg_temp.become('e3');
select is_empty('select 1 from public.my_canceled_notices()', 'Not someone who said not going');
select public.dismiss_canceled(array['00000000-0000-0000-0000-0000000001c1']::uuid[]);
select pg_temp.become('e2');
select is((select count(*) from public.my_canceled_notices()), 2::bigint, 'Nobody dismisses them for someone else');
select public.dismiss_canceled(array['00000000-0000-0000-0000-0000000001c1']::uuid[]);
select results_eq('select title from public.my_canceled_notices()', $$ values ('Ride 2') $$, 'Dismissing one leaves the other');

select pg_temp.become('e1');
update public.events set canceled_at = null where title = 'Ride 1';
update public.events set canceled_at = now() + interval '1 minute' where title = 'Ride 1';
select pg_temp.become('e2');
select is((select count(*) from public.my_canceled_notices()), 2::bigint, 'Canceled again, told again');
select pg_temp.become('e1');
update public.events set canceled_at = null where title = 'Ride 2';
select pg_temp.become('e2');
select results_eq('select title from public.my_canceled_notices()', $$ values ('Ride 1') $$, 'Back on, so no message');

select throws_ok('select 1 from public.canceled_dismissals', '42501', null, 'Nobody reads who dismissed what');
set local role anon;
select throws_ok('select 1 from public.my_canceled_notices()', '42501', null, 'Visitors see nothing');
select throws_ok('select public.dismiss_canceled(array[]::uuid[])', '42501', null, 'And change nothing');
select * from finish();
rollback;
