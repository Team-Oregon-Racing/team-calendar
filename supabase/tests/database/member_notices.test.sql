-- Messages at the top of the app: chosen to lead or sweep, and answered suggestions
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(17);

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
select ('00000000-0000-0000-0000-0000000001b' || n)::uuid, 'ride', 'Ride ' || n, now() + n * interval '1 day',
  (select id from organizers where is_team), 'team' from generate_series(1, 2) n;
insert into public.pace_groups (id, event_id, name)
select ('00000000-0000-0000-0000-0000000002b' || n)::uuid, ('00000000-0000-0000-0000-0000000001b' || n)::uuid, 'A' from generate_series(1, 2) n;
insert into public.event_suggestions (id, member_id, form, status, decided_by, decided_at) values
  ('00000000-0000-0000-0000-0000000003b1', '00000000-0000-0000-0000-0000000000e2', '{"title":"One"}', 'declined', '00000000-0000-0000-0000-0000000000e1', now()),
  ('00000000-0000-0000-0000-0000000003b2', '00000000-0000-0000-0000-0000000000e2', '{"title":"Two"}', 'declined', '00000000-0000-0000-0000-0000000000e1', now());

set local role authenticated;
select pg_temp.become('e1');
update public.pace_groups set lead_id = '00000000-0000-0000-0000-0000000000e2' where id = '00000000-0000-0000-0000-0000000002b1';
update public.pace_groups set sweep_id = '00000000-0000-0000-0000-0000000000e2', lead_id = '00000000-0000-0000-0000-0000000000e1'
  where id = '00000000-0000-0000-0000-0000000002b2';
select is_empty('select 1 from public.my_lead_notices()', 'No message about a spot you gave yourself');
select is_empty('select 1 from public.lead_notices', 'Admins do not see other people''s messages');

select pg_temp.become('e2');
select results_eq('select title, role from public.my_lead_notices()', $$ values ('Ride 1', 'lead'), ('Ride 2', 'sweep') $$, 'The member hears about both');
select throws_ok($$ insert into public.lead_notices (member_id, event_id, role) values ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000001b1', 'lead') $$,
  '42501', null, 'Members can not make messages up');

select pg_temp.become('e3');
select is_empty('select 1 from public.my_lead_notices()', 'Nobody else gets them');
delete from public.lead_notices;
select pg_temp.become('e2');
select is((select count(*) from public.my_lead_notices()), 2::bigint, 'Or can dismiss them');

delete from public.lead_notices where event_id = '00000000-0000-0000-0000-0000000001b1';
select results_eq('select title from public.my_lead_notices()', $$ values ('Ride 2') $$, 'Dismissing one leaves the other');

select pg_temp.become('e1');
update public.pace_groups set lead_id = lead_id, name = 'B' where id = '00000000-0000-0000-0000-0000000002b1';
select pg_temp.become('e2');
select is((select count(*) from public.my_lead_notices()), 1::bigint, 'Saving the event again does not bring it back');

select pg_temp.become('e1');
update public.events set canceled_at = now() where id = '00000000-0000-0000-0000-0000000001b2';
select pg_temp.become('e2');
select is_empty('select 1 from public.my_lead_notices()', 'None for a canceled event');
select pg_temp.become('e1');
update public.events set canceled_at = null where id = '00000000-0000-0000-0000-0000000001b2';
update public.pace_groups set sweep_id = null where id = '00000000-0000-0000-0000-0000000002b2';
select pg_temp.become('e2');
select is_empty('select 1 from public.my_lead_notices()', 'None once someone else took them off it');
select pg_temp.become('e1');
update public.pace_groups set sweep_id = '00000000-0000-0000-0000-0000000000e2' where id = '00000000-0000-0000-0000-0000000002b2';
select pg_temp.become('e2');
select is((select count(*) from public.my_lead_notices()), 1::bigint, 'Chosen again, told again');
reset role;
-- As if time had passed: the calendar itself won't move an event into the past.
set local session_replication_role = replica;
update public.events set starts_at = now() - interval '3 days' where id = '00000000-0000-0000-0000-0000000001b2';
set local session_replication_role = origin;
set local role authenticated;
select is_empty('select 1 from public.my_lead_notices()', 'None once it is over');

select pg_temp.become('e3');
select public.dismiss_answers(array['00000000-0000-0000-0000-0000000003b1']::uuid[]);
select pg_temp.become('e2');
select is((select count(*) from public.event_suggestions where answer_seen_at is null), 2::bigint, 'Only the person who suggested it can dismiss the answer');
select public.dismiss_answers(array['00000000-0000-0000-0000-0000000003b1']::uuid[]);
select results_eq('select id from public.event_suggestions where answer_seen_at is null', $$ values ('00000000-0000-0000-0000-0000000003b2'::uuid) $$, 'Dismissing one answer leaves the other');

reset role;
select set_config('request.jwt.claims', '', true);
update public.pace_groups set lead_id = '00000000-0000-0000-0000-0000000000e3' where id = '00000000-0000-0000-0000-0000000002b1';
select is((select count(*) from public.lead_notices where member_id = '00000000-0000-0000-0000-0000000000e3'), 0::bigint, 'None for what the system sets up');
set local role anon;
select throws_ok('select 1 from public.lead_notices', '42501', null, 'Visitors see nothing');
select throws_ok('select 1 from public.my_lead_notices()', '42501', null, 'Not through the function either');
select * from finish();
rollback;
