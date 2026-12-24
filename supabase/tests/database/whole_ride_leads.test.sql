-- Checks the lead and sweep of a ride without pace groups (see the
-- whole_ride_leads migration).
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

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

create function pg_temp.save(organizer text, groups jsonb, id uuid default null) returns uuid language sql as $$
  select public.admin_save_event(jsonb_build_object('id', id, 'type', 'ride', 'title', 'Together', 'audience', 'team',
    'start_date', '2027-03-02', 'new_organizer', organizer, 'pace_groups', groups)) $$;
create temp table ride as select pg_temp.save('Team Oregon',
  '[{"name":"Entire ride","whole_ride":true,"lead_id":"00000000-0000-0000-0000-0000000000f1"}]') as id;
create function pg_temp.grp(col text) returns text language sql as
$$ select to_jsonb(g)->>col from public.pace_groups g where event_id = (select id from ride) $$;
create function pg_temp.reply(col text) returns text language sql as
$$ select to_jsonb(r)->>col from public.rsvps r where event_id = (select id from ride) and member_id = '00000000-0000-0000-0000-0000000000f1' $$;

select is(pg_temp.grp('whole_ride'), 'true', 'the ride has a spot for the whole ride');
select is(pg_temp.grp('lead_id'), '00000000-0000-0000-0000-0000000000f1', 'with its lead');
select is(pg_temp.reply('response'), 'going', 'who is signed up');
select is(pg_temp.reply('pace_group_id'), null, 'without a pace group');
select throws_ok(
  $$ insert into public.pace_groups (event_id, name, whole_ride) select id, 'Again', true from ride $$,
  '23505', null, 'a ride has only one such spot');

update public.rsvps set response = 'not_going' where event_id = (select id from ride);
select is(pg_temp.grp('lead_id'), null, 'the lead can step down');
select is(pg_temp.grp('lead_out_id'), '00000000-0000-0000-0000-0000000000f1', 'and is remembered');
update public.pace_groups set lead_id = '00000000-0000-0000-0000-0000000000f1' where event_id = (select id from ride);
select is(pg_temp.reply('response'), 'going', 'choosing them again signs them up again');

select pg_temp.save('Team Oregon', jsonb_build_array(jsonb_build_object('id', pg_temp.grp('id'), 'name', 'Entire ride')), (select id from ride));
select is(pg_temp.grp('whole_ride'), 'true', 'a form that does not mention it leaves it alone');

select pg_temp.save('Team Oregon', '[{"name":"A","lead_id":"00000000-0000-0000-0000-0000000000f1"}]', (select id from ride));
select is(pg_temp.grp('whole_ride'), 'false', 'splitting the ride into pace groups replaces it');
select is(pg_temp.reply('pace_group_id'), pg_temp.grp('id'), 'and the lead is in the group they lead');

update ride set id = pg_temp.save('Cyclepath',
  '[{"name":"Entire ride","whole_ride":true,"lead_id":"00000000-0000-0000-0000-0000000000f1"}]');
select is(pg_temp.grp('lead_id'), null, 'another club''s ride has no lead of ours');

select * from finish();
rollback;
