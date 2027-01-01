-- Checks that nobody has two lead or sweep spots on one event (see the
-- one_spot_each migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(13);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member'),
  ('lou@example.com', 'Lou Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f2', 'lou@example.com', 'authenticated', 'authenticated');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);

create temp table ride as select public.admin_save_event(jsonb_build_object('type', 'ride', 'title', 'Two groups', 'audience', 'team',
  'start_date', to_char(now() + interval '30 days', 'YYYY-MM-DD'), 'new_organizer', 'Team Oregon', 'pace_groups',
  '[{"name":"A","lead_id":"00000000-0000-0000-0000-0000000000f1"},{"name":"B","lead_id":"00000000-0000-0000-0000-0000000000f2"}]'::jsonb)) as id;
create function pg_temp.grp(which text, col text) returns text language sql as
$$ select to_jsonb(g)->>col from public.pace_groups g where event_id = (select id from ride) and name = which $$;
create function pg_temp.change(which text, role text, was text, now text) returns jsonb language sql as
$$ select jsonb_build_object('group_id', pg_temp.grp(which, 'id'), 'role', role, 'was', was, 'now', now) $$;
-- The rule waits until everything is saved; this is that moment.
create function pg_temp.try(changes jsonb) returns void language plpgsql as $$
begin
  perform public.save_leads(changes);
  set constraints all immediate;
  set constraints all deferred;
end $$;

select lives_ok('set constraints all immediate', 'a lead for each group is fine');
set constraints all deferred;

select throws_ok(
  $$ select pg_temp.try(jsonb_build_array(pg_temp.change('A', 'sweep', null, '00000000-0000-0000-0000-0000000000f1'))) $$,
  'P0001', 'Kai Member already has a spot on this event. Each person can lead or sweep only one group.', 'a lead can''t sweep too');
select throws_ok(
  $$ select pg_temp.try(jsonb_build_array(pg_temp.change('B', 'lead', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f1'))) $$,
  'P0001', null, 'or lead another group');
select is(pg_temp.grp('B', 'lead_id'), '00000000-0000-0000-0000-0000000000f2', 'and nothing was saved');

select lives_ok(
  $$ select pg_temp.try(jsonb_build_array(
    pg_temp.change('A', 'lead', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2'),
    pg_temp.change('B', 'lead', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f1'))) $$,
  'two leads can swap groups');
select is(pg_temp.grp('A', 'lead_id'), '00000000-0000-0000-0000-0000000000f2', 'and they did');
select throws_like(
  $$ select pg_temp.try(jsonb_build_array(pg_temp.change('A', 'lead', null, '00000000-0000-0000-0000-0000000000e9'))) $$,
  'Someone changed this%', 'a spot that changed in the meantime is left alone');

-- Volunteering
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select throws_ok(
  $$ select public.offer_to_lead(pg_temp.grp('A', 'id')::uuid, 'sweep') $$,
  'P0001', 'You already lead or sweep on this event.', 'someone with a spot can''t offer to take another');
select throws_like(
  $$ select public.save_leads(jsonb_build_array(pg_temp.change('A', 'sweep', null, '00000000-0000-0000-0000-0000000000f1'))) $$,
  '%', 'and a member can''t save leads');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select pg_temp.try(jsonb_build_array(pg_temp.change('B', 'lead', '00000000-0000-0000-0000-0000000000f1', null)));
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select public.offer_to_lead(pg_temp.grp('B', 'id')::uuid, 'lead');
select public.offer_to_lead(pg_temp.grp('B', 'id')::uuid, 'sweep');
select is((select count(*)::int from public.lead_offers where member_id = '00000000-0000-0000-0000-0000000000f1'), 2, 'they can offer to do either');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select public.admin_answer_offer((select id from public.lead_offers where pace_group_id = pg_temp.grp('B', 'id')::uuid and role = 'lead' and status = 'waiting'), true);
select is(pg_temp.grp('B', 'lead_id'), '00000000-0000-0000-0000-0000000000f1', 'one is approved');
select is((select count(*)::int from public.lead_offers where pace_group_id = pg_temp.grp('B', 'id')::uuid and status = 'waiting'), 0, 'and the other goes');
select lives_ok('set constraints all immediate', 'with one spot each');

select * from finish();
rollback;
