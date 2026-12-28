-- WTFNB+ stays private, moved events say so, "New" on cards, answered suggestions
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

-- Sample events from seed.sql would count as new too.
delete from public.events;

insert into public.invites (email, full_name, role) values
  ('ada@example.com', 'Ada Admin', 'admin'),
  ('mia@example.com', 'Mia Member', 'member'),
  ('wyn@example.com', 'Wyn WTFNB', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000aa01', 'ada@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000aa02', 'mia@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000aa03', 'wyn@example.com', 'authenticated', 'authenticated');
update public.members set wtfnb = true where id = '00000000-0000-0000-0000-00000000aa03';
insert into public.events (id, type, title, starts_at, created_at, audience, times_tbd) values
  ('00000000-0000-0000-0000-00000000ee01', 'off_bike', 'Old talk', '2099-05-01 18:00-07', now() - interval '3 days', 'team', false),
  ('00000000-0000-0000-0000-00000000ee02', 'off_bike', 'New talk', '2099-05-02 18:00-07', now(), 'team', false),
  ('00000000-0000-0000-0000-00000000ee03', 'off_bike', 'New board talk', '2099-05-03 18:00-07', now(), 'admins', false),
  ('00000000-0000-0000-0000-00000000ee04', 'off_bike', 'No time yet', '2099-05-04 00:00-07', now() - interval '3 days', 'team', true);
insert into public.event_visits (member_id, new_since) values
  ('00000000-0000-0000-0000-00000000aa02', now() - interval '1 day');
insert into public.event_suggestions (id, member_id, form, status, decided_at) values
  ('00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-00000000aa02', '{"title":"A"}', 'declined', now()),
  ('00000000-0000-0000-0000-00000000cc02', '00000000-0000-0000-0000-00000000aa03', '{"title":"B"}', 'declined', now());

-- Mia, a regular member
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa02","role":"authenticated"}', true);
select throws_ok($$ select wtfnb from public.members $$, '42501', null, 'Members cannot read who is WTFNB+');
select throws_ok($$ select id from public.members where wtfnb $$, '42501', null, 'Nor find out by filtering');
select is_empty($$ select * from public.wtfnb_members() $$, 'Asking the function tells them nothing about others');

select set_eq($$ select public.new_events() $$, $$ values ('00000000-0000-0000-0000-00000000ee02'::uuid) $$,
  'New: added since the first visit, and not an admins only event');
select public.mark_event_opened('00000000-0000-0000-0000-00000000ee02');
select public.mark_event_opened('00000000-0000-0000-0000-00000000ee02');
select is_empty($$ select public.new_events() $$, 'Opening it, even twice, ends that');
select public.mark_event_opened('00000000-0000-0000-0000-00000000ee03');
select is((select count(*)::int from public.event_opens), 1, 'An event they cannot see is not noted');
select throws_ok(
  $$ insert into public.event_opens (member_id, event_id) values ('00000000-0000-0000-0000-00000000aa03', '00000000-0000-0000-0000-00000000ee01') $$,
  '42501', null, 'Nor can they note it for someone else');

select public.mark_suggestions_seen();
select isnt((select answer_seen_at from public.event_suggestions where id = '00000000-0000-0000-0000-00000000cc01'), null,
  'Seeing an answer is noted');

-- Wyn
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa03","role":"authenticated"}', true);
select set_eq($$ select * from public.wtfnb_members() $$, $$ values ('00000000-0000-0000-0000-00000000aa03'::uuid) $$,
  'A member can read their own');
select is((select answer_seen_at from public.event_suggestions), null, 'Someone else seeing theirs changes nothing here');
select is_empty($$ select * from public.event_opens $$, 'What others opened stays private');
select lives_ok($$ update public.members set wtfnb = true where id = auth.uid() $$, 'And set it');

-- Ada, an admin
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000aa01","role":"authenticated"}', true);
select ok('00000000-0000-0000-0000-00000000aa03' in (select * from public.wtfnb_members()), 'Admins can see it');

create function pg_temp.moved(ev uuid) returns text language sql as
$$ select coalesce(to_char(moved_from at time zone 'America/Los_Angeles', 'MM-DD HH24:MI'), 'none')
     || case when date_changed_at is null then '' else ' marked' end from public.events where id = ev $$;
update public.events set title = 'Old talk, renamed' where id = '00000000-0000-0000-0000-00000000ee01';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee01'), 'none', 'Other changes are not a move');
update public.events set starts_at = '2099-05-08 18:00-07' where id = '00000000-0000-0000-0000-00000000ee01';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee01'), '05-01 18:00 marked', 'A moved event keeps its old time');
update public.events set starts_at = '2099-05-09 18:00-07' where id = '00000000-0000-0000-0000-00000000ee01';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee01'), '05-01 18:00 marked', 'Moving it again keeps the first');
update public.events set starts_at = '2099-05-01 18:00-07' where id = '00000000-0000-0000-0000-00000000ee01';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee01'), 'none', 'Moving it back clears the note');
update public.events set starts_at = '2099-05-01 19:00-07' where id = '00000000-0000-0000-0000-00000000ee01';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee01'), '05-01 18:00 marked', 'A new time on the same day counts');
update public.events set starts_at = '2099-05-04 09:00-07', times_tbd = false where id = '00000000-0000-0000-0000-00000000ee04';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee04'), 'none marked', 'Setting a time that was TBD counts as a change');
select is((select was_tbd from public.events where id = '00000000-0000-0000-0000-00000000ee04'), true, 'and says it was TBD');
update public.events set starts_at = '2099-05-04 10:00-07' where id = '00000000-0000-0000-0000-00000000ee04';
select is((select was_tbd from public.events where id = '00000000-0000-0000-0000-00000000ee04'), true, 'Still so after adjusting that time');
update public.events set starts_at = '2099-05-06 10:00-07' where id = '00000000-0000-0000-0000-00000000ee04';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee04') || (select was_tbd from public.events where id = '00000000-0000-0000-0000-00000000ee04'),
  '05-04 10:00 markedfalse', 'Moving it to another day says the day instead');
update public.events set starts_at = '2099-05-06 00:00-07', times_tbd = true, was_tbd = true where id = '00000000-0000-0000-0000-00000000ee04';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee04'), '05-04 10:00 marked', 'Back to TBD keeps the note about the day');
update public.events set starts_at = '2099-05-05 18:00-07' where id = '00000000-0000-0000-0000-00000000ee02';
select is(pg_temp.moved('00000000-0000-0000-0000-00000000ee02'), 'none', 'Nor does fixing one just added');

select * from finish();
rollback;
