-- Members volunteer to lead or sweep, and admins answer
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(24);
-- Leaves the sample offers out of the counts (all undone at the end)
delete from public.lead_offers;

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'), ('bo@example.com', 'Bo Member', 'member'), ('cy@example.com', 'Cy Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'bo@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e3', 'cy@example.com', 'authenticated', 'authenticated');
create function pg_temp.become(n text) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000' || n || '","role":"authenticated"}', true) $$;

insert into public.events (id, type, title, starts_at, organizer_id, wtfnb_only, canceled_at, audience) values
  ('00000000-0000-0000-0000-0000000001a1', 'ride', 'Team Ride', now() + interval '3 days', (select id from organizers where is_team), false, null, 'team'),
  ('00000000-0000-0000-0000-0000000001a2', 'ride', 'Other Ride', now() + interval '3 days', (select id from organizers where not is_team limit 1), false, null, 'team'),
  ('00000000-0000-0000-0000-0000000001a3', 'ride', 'W Ride', now() + interval '3 days', (select id from organizers where is_team), true, null, 'team'),
  ('00000000-0000-0000-0000-0000000001a4', 'ride', 'Canceled', now() + interval '3 days', (select id from organizers where is_team), false, now(), 'team'),
  ('00000000-0000-0000-0000-0000000001a5', 'ride', 'Past', now() - interval '3 days', (select id from organizers where is_team), false, null, 'team'),
  ('00000000-0000-0000-0000-0000000001a6', 'ride', 'Secret', now() + interval '3 days', (select id from organizers where is_team), false, null, 'admins');
insert into public.pace_groups (id, event_id, name)
select ('00000000-0000-0000-0000-0000000002a' || n)::uuid, ('00000000-0000-0000-0000-0000000001a' || n)::uuid, 'A' from generate_series(1, 6) n;
create function pg_temp.offer(n int, r text default 'lead') returns void language sql as
$$ select public.offer_to_lead(('00000000-0000-0000-0000-0000000002a' || n)::uuid, r, 'Happy to') $$;

set local role authenticated;
select pg_temp.become('e2');
select lives_ok('select pg_temp.offer(1)', 'A member can offer to lead');
select lives_ok($$ select pg_temp.offer(1, 'sweep') $$, 'And to sweep');
select throws_ok('select pg_temp.offer(2)', 'P0001', 'Only rides and runs organized by Team Oregon have a lead and sweep.', 'Not on other clubs'' rides');
select throws_ok('select pg_temp.offer(3)', 'P0001', 'This event is WTFNB+ only.', 'WTFNB+ only rides need a WTFNB+ lead');
select throws_ok('select pg_temp.offer(4)', 'P0001', 'This event has been canceled.', 'Not on a canceled ride');
select throws_ok('select pg_temp.offer(5)', 'P0001', 'This event has already started.', 'Not on a past ride');
select throws_ok('select pg_temp.offer(6)', 'P0001', 'This event no longer exists.', 'Admins only events stay hidden');
select throws_ok($$ insert into public.lead_offers (pace_group_id, role, member_id) values ('00000000-0000-0000-0000-0000000002a1', 'lead', '00000000-0000-0000-0000-0000000000e3') $$,
  '42501', null, 'Nobody can offer for someone else');
select throws_ok($$ update public.lead_offers set status = 'accepted' $$, '42501', null, 'Members can not accept their own offer');
select throws_ok($$ select public.admin_answer_offer((select id from public.lead_offers where role = 'lead'), true) $$,
  '42501', 'Only admins and event managers can answer offers.', 'Only admins answer');

select pg_temp.become('e3');
select is_empty('select 1 from public.lead_offers', 'Members do not see each other''s offers');
select pg_temp.offer(1);
select pg_temp.offer(1, 'sweep');

select pg_temp.become('e1');
select is((select count(*)::int from public.lead_offers), 4, 'Admins see them all');
select public.admin_answer_offer((select id from public.lead_offers where role = 'sweep' and member_id = '00000000-0000-0000-0000-0000000000e2'), false, ' Next time! ');
select is((select status || ':' || reply from public.lead_offers where role = 'sweep' and member_id = '00000000-0000-0000-0000-0000000000e2'),
  'declined:Next time!', 'Declining can say why');
select pg_temp.become('e2');
select throws_ok($$ select pg_temp.offer(1, 'sweep') $$, 'P0001', 'An admin has already answered your offer for this spot.', 'A declined offer can not be repeated');

select pg_temp.become('e1');
select public.admin_answer_offer((select id from public.lead_offers where role = 'lead' and member_id = '00000000-0000-0000-0000-0000000000e2'), true);
select is((select lead_id from public.pace_groups where id = '00000000-0000-0000-0000-0000000002a1'),
  '00000000-0000-0000-0000-0000000000e2'::uuid, 'Accepting makes them the lead');
select is((select response from public.rsvps where event_id = '00000000-0000-0000-0000-0000000001a1' and member_id = '00000000-0000-0000-0000-0000000000e2'),
  'going', 'And signs them up');
select is((select string_agg(status, ',' order by member_id) from public.lead_offers where role = 'lead'), 'accepted,filled', 'The other offer closes');
select throws_ok($$ select public.admin_answer_offer((select id from public.lead_offers where status = 'filled'), true) $$,
  'P0001', 'This offer was already answered or taken back.', 'An answer is final');
select is((select count(*)::int from public.lead_offers where status = 'waiting'), 1, 'And leaves the others waiting');

select pg_temp.become('e3');
select throws_ok('select pg_temp.offer(1)', 'P0001', 'Someone already has this spot. Reload the page to see who.', 'A taken spot takes no offers');
insert into public.rsvps (event_id, member_id, response) values ('00000000-0000-0000-0000-0000000001a1', auth.uid(), 'not_going');
select is_empty($$ select 1 from public.lead_offers where status = 'waiting' $$, 'Not going takes the offer back');
select pg_temp.offer(1, 'sweep');
delete from public.lead_offers where role = 'sweep';
select is_empty($$ select 1 from public.lead_offers where role = 'sweep' $$, 'A waiting offer can be taken back');
delete from public.lead_offers;
select is((select count(*)::int from public.lead_offers), 1, 'An answered one can not');

-- Someone who steps down leaves a spot that takes offers again.
select pg_temp.become('e2');
update public.rsvps set response = 'not_going' where member_id = auth.uid();
select pg_temp.become('e3');
select pg_temp.offer(1);
select is((select status from public.lead_offers where role = 'lead'), 'waiting', 'An open spot takes offers again');

select * from finish();
rollback;
