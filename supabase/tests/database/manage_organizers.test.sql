-- Checks who can change the list of organizers (see the manage_organizers migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated');
insert into public.organizers (id, name) values
  ('00000000-0000-0000-0000-00000000a001', 'Busy Test Club'),
  ('00000000-0000-0000-0000-00000000a002', 'Idle Test Club');
insert into public.events (type, title, starts_at, organizer_id) values
  ('ride', 'Test ride', now() + interval '1 day', '00000000-0000-0000-0000-00000000a001');

select is((select count(*)::int from public.organizers where name = 'Mudslinger Events'), 1, 'Mudslinger has its full name');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
update public.organizers set name = 'Taken over' where id = '00000000-0000-0000-0000-00000000a002';
delete from public.organizers where id = '00000000-0000-0000-0000-00000000a002';
select is((select name from public.organizers where id = '00000000-0000-0000-0000-00000000a002'), 'Idle Test Club', 'members cannot change or delete one');
select throws_ok($$ insert into public.organizers (name) values ('Mine') $$, '42501', null, 'or add one');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select lives_ok($$ update public.organizers set name = 'Renamed Club' where id = '00000000-0000-0000-0000-00000000a001' $$, 'admins can rename one');
select throws_ok($$ delete from public.organizers where id = '00000000-0000-0000-0000-00000000a001' $$, '23503', null, 'but not delete one with events');
select lives_ok($$ delete from public.organizers where id = '00000000-0000-0000-0000-00000000a002' $$, 'only one without');
select throws_ok($$ delete from public.organizers where is_team $$, 'P0001', null, 'and never Team Oregon');
select throws_ok($$ update public.organizers set is_team = false where is_team $$, 'P0001', null, 'which stays the team');
select throws_ok($$ insert into public.organizers (name, is_team) values ('Second Team', true) $$, '23505', null, 'the only one');

select * from finish();
rollback;
