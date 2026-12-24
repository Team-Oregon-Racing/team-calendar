-- Checks "not going" on rides and races, and leads and sweeps who step down
-- (see the not_going_everywhere migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member'),
  ('jo@example.com', 'Jo Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f2', 'jo@example.com', 'authenticated', 'authenticated');
insert into public.events (id, type, title, starts_at, audience) values
  ('00000000-0000-0000-0000-00000000e001', 'ride', 'Test ride', now() + interval '1 day', 'team'),
  ('00000000-0000-0000-0000-00000000e002', 'race', 'Test race', now() + interval '2 days', null);
update public.events set organizer_id = (select id from public.organizers where is_team);
insert into public.pace_groups (id, event_id, name, lead_id, sweep_id) values
  ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000e001', 'A',
   '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2');
create function pg_temp.spot(col text) returns text language sql as
$$ select to_jsonb(g)->>col from public.pace_groups g where id = '00000000-0000-0000-0000-00000000b001' $$;
create function pg_temp.reply(who text) returns text language sql as
$$ select response from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e001' and member_id = ('00000000-0000-0000-0000-0000000000' || who)::uuid $$;

-- Kai leads and Jo sweeps. Jo might not make it.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}', true);
update public.rsvps set response = 'maybe' where event_id = '00000000-0000-0000-0000-00000000e001' and member_id = '00000000-0000-0000-0000-0000000000f2';
select is(pg_temp.spot('sweep_id'), '00000000-0000-0000-0000-0000000000f2', 'a sweep who says maybe is still the sweep');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
update public.pace_groups set lead_id = lead_id, sweep_id = sweep_id, description = 'Edited' where id = '00000000-0000-0000-0000-00000000b001';
select is(pg_temp.reply('f2'), 'maybe', 'saving the event leaves their maybe alone');

-- Kai can't come
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select lives_ok($$ update public.rsvps set response = 'not_going' where event_id = '00000000-0000-0000-0000-00000000e001' and member_id = '00000000-0000-0000-0000-0000000000f1' $$, 'a lead can say not going');
select is(pg_temp.spot('lead_id'), null, 'which takes them off as lead');
select is(pg_temp.spot('lead_out_id'), '00000000-0000-0000-0000-0000000000f1', 'and remembers who stepped down');
select is(pg_temp.spot('sweep_id'), '00000000-0000-0000-0000-0000000000f2', 'the sweep stays');
select is(pg_temp.reply('f2'), 'maybe', 'with the same reply');
select is((select pace_group_id from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e001' and member_id = '00000000-0000-0000-0000-0000000000f1'), null, 'not going has no pace group');
update public.rsvps set response = 'going' where event_id = '00000000-0000-0000-0000-00000000e001' and member_id = '00000000-0000-0000-0000-0000000000f1';
select is(pg_temp.spot('lead_id'), null, 'going again does not make them lead again');

-- Jo takes back their reply
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}', true);
delete from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e001' and member_id = '00000000-0000-0000-0000-0000000000f2';
select is(pg_temp.spot('sweep_id'), null, 'removing a reply also steps down');
select is(pg_temp.spot('sweep_out_id'), '00000000-0000-0000-0000-0000000000f2', 'and is remembered');

-- Amy finds a new lead
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
update public.pace_groups set lead_id = '00000000-0000-0000-0000-0000000000f2' where id = '00000000-0000-0000-0000-00000000b001';
select is(pg_temp.spot('lead_out_id'), null, 'a new lead fills the spot');
select is(pg_temp.reply('f2'), 'going', 'and is signed up');

-- Races
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select lives_ok($$ insert into public.rsvps (event_id, member_id, response, racing) values ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000f1', 'not_going', true) $$, 'not going to a race needs no role');
select is((select racing from public.rsvps where event_id = '00000000-0000-0000-0000-00000000e002'), false, 'and is not racing');
select throws_ok($$ update public.rsvps set response = 'going' where event_id = '00000000-0000-0000-0000-00000000e002' $$,
  'P0001', 'Pick racing, volunteering or spectating.', 'going to one still does');

-- Deleting an event with a lead still works, and so does removing a member
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select lives_ok($$ delete from public.events where id = '00000000-0000-0000-0000-00000000e001' $$, 'an event with a lead can be deleted');
reset role;
insert into public.events (id, type, title, starts_at) values ('00000000-0000-0000-0000-00000000e003', 'ride', 'Another', now() + interval '1 day');
update public.events set organizer_id = (select id from public.organizers where is_team);
insert into public.pace_groups (event_id, name, lead_id) values ('00000000-0000-0000-0000-00000000e003', 'A', '00000000-0000-0000-0000-0000000000f2');
select lives_ok($$ delete from auth.users where id = '00000000-0000-0000-0000-0000000000f2' $$, 'and so can a member who leads');

select * from finish();
rollback;
