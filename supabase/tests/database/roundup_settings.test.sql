-- When the weekly Slack roundup goes out (see the roundup_settings migration)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

update public.slack_settings set roundup_on = true, roundup_day = 0, roundup_hour = 5, roundup_posted_on = null;

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values ('amy@example.com', 'Amy Admin', 'admin'), ('kai@example.com', 'Kai Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'kai@example.com', 'authenticated', 'authenticated');
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;

set local role authenticated;
select pg_temp.become(2);
select is_empty('select * from public.slack_settings', 'Members cannot see the settings');
select is_empty('update public.slack_settings set roundup_day = 3 returning id', 'nor change them');
select pg_temp.become(1);
select results_eq('select roundup_on, roundup_day::int, roundup_hour::int from public.slack_settings', $$ values (true, 0, 5) $$, 'Admins see them');
select lives_ok('update public.slack_settings set roundup_on = false, roundup_day = 3, roundup_hour = 18', 'and can change them');
select throws_ok('update public.slack_settings set roundup_day = 7', '23514', null, 'to a real day');
select throws_ok('update public.slack_settings set roundup_hour = 24', '23514', null, 'and a real hour');
select throws_ok('update public.slack_settings set roundup_posted_on = current_date', '42501', null, 'but not when it last posted');
select throws_ok('insert into public.slack_settings default values', '42501', null, 'There is only one set');
set local role service_role;
select lives_ok('update public.slack_settings set roundup_posted_on = current_date', 'The job notes when it posted');
select * from finish();
rollback;
