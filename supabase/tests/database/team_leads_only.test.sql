-- Checks that only Team Oregon's own rides have leads and sweeps (see the
-- team_leads_only migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated');
create function pg_temp.org(n text) returns uuid language sql as $$ select id from public.organizers where name = n $$;
insert into public.events (id, type, title, starts_at, audience, organizer_id) values
  ('00000000-0000-0000-0000-00000000e001', 'ride', 'Ours', now() + interval '1 day', 'team', pg_temp.org('Team Oregon')),
  ('00000000-0000-0000-0000-00000000e002', 'ride', 'Theirs', now() + interval '1 day', 'team', pg_temp.org('Cyclepath')),
  ('00000000-0000-0000-0000-00000000e003', 'ride', 'Nobody''s', now() + interval '1 day', 'team', null);

select is((select count(*)::int from public.organizers where is_team), 1, 'one organizer is the team');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
insert into public.pace_groups (event_id, name, lead_id)
  select id, 'A', '00000000-0000-0000-0000-0000000000f1' from public.events where id::text like '00000000-0000-0000-0000-00000000e00%';
create function pg_temp.lead(n int) returns uuid language sql as
$$ select lead_id from public.pace_groups where event_id = ('00000000-0000-0000-0000-00000000e00' || n)::uuid $$;
create function pg_temp.replies(n int) returns int language sql as
$$ select count(*)::int from public.rsvps where event_id = ('00000000-0000-0000-0000-00000000e00' || n)::uuid $$;

select is(pg_temp.lead(1), '00000000-0000-0000-0000-0000000000f1', 'our own ride has a lead');
select is(pg_temp.replies(1), 1, 'who is signed up');
select is(pg_temp.lead(2), null, 'another club''s ride does not');
select is(pg_temp.replies(2), 0, 'and nobody is signed up for it');
select is(pg_temp.lead(3), null, 'nor does a ride with no organizer');
update public.pace_groups set lead_id = '00000000-0000-0000-0000-0000000000f1' where event_id = '00000000-0000-0000-0000-00000000e002';
select is(pg_temp.lead(2), null, 'a lead cannot be added to it later either');

-- Changing the organizer
update public.events set title = 'Ours, renamed' where id = '00000000-0000-0000-0000-00000000e001';
select isnt(pg_temp.lead(1), null, 'other changes leave the lead alone');
update public.events set organizer_id = pg_temp.org('Cyclepath') where id = '00000000-0000-0000-0000-00000000e001';
select is(pg_temp.lead(1), null, 'handing our ride to another club takes the lead off');
select is(pg_temp.replies(1), 1, 'who is still going');
update public.events set organizer_id = pg_temp.org('Team Oregon') where id = '00000000-0000-0000-0000-00000000e002';
update public.pace_groups set lead_id = '00000000-0000-0000-0000-0000000000f1' where event_id = '00000000-0000-0000-0000-00000000e002';
select isnt(pg_temp.lead(2), null, 'and a ride that becomes ours can have one');
update public.organizers set name = 'Team Oregon Racing' where is_team;
update public.pace_groups set description = 'Edited' where event_id = '00000000-0000-0000-0000-00000000e002';
select isnt(pg_temp.lead(2), null, 'even if Team Oregon is renamed');

select * from finish();
rollback;
