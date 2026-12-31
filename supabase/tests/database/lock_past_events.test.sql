-- What admins can still change once an event is over
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(21);

-- Made-up people (never real members). Person 1 is an admin.
insert into public.invites (email, full_name, role)
select 'p' || n || '@example.com', 'Person ' || n, case when n = 1 then 'admin' else 'member' end from generate_series(1, 3) n;
insert into auth.users (id, email, aud, role)
select ('00000000-0000-0000-0000-0000000000e' || n)::uuid, 'p' || n || '@example.com', 'authenticated', 'authenticated' from generate_series(1, 3) n;
create function pg_temp.who(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000e' || n)::uuid $$;
create function pg_temp.become(n int) returns void language sql as
$$ select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e' || n || '","role":"authenticated"}', true) $$;
create function pg_temp.ev(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000001a' || n)::uuid $$;

-- 1 is over, 2 was added after it was over, 3 is still to come
insert into public.events (id, type, title, starts_at, ends_at, organizer_id, vibe, created_at)
select pg_temp.ev(n), 'ride', 'Event ' || n, now() + s, now() + s + interval '1 hour', (select id from organizers where is_team), 'social', now() + c
from (values (1, interval '-1 day', interval '-9 days'), (2, '-1 day', '0'), (3, '1 day', '-9 days')) v (n, s, c);
insert into public.event_options (id, event_id, name) values (pg_temp.ev(8), pg_temp.ev(1), '20 mi');
insert into public.pace_groups (id, event_id, name, lead_id) values (pg_temp.ev(9), pg_temp.ev(1), 'A', pg_temp.who(2));
insert into public.event_links (id, event_id, label, url) values (pg_temp.ev(7), pg_temp.ev(1), 'Flyer', 'https://example.com/flyer');
insert into public.lead_ratings (event_id, member_id, rated_id, stars) values (pg_temp.ev(1), pg_temp.who(1), pg_temp.who(2), 5);

set local role authenticated;
select pg_temp.become(1);
select throws_like('update public.events set starts_at = now() + interval ''9 days'', ends_at = null where id = pg_temp.ev(1)', 'This event is over.%', 'The date of a past event is locked');
select throws_like('update public.events set location_name = ''Elsewhere'' where id = pg_temp.ev(1)', 'This event is over.%', 'And the place');
select throws_like('update public.events set canceled_at = now() where id = pg_temp.ev(1)', 'This event is over.%', 'It can''t be canceled');
select throws_like('delete from public.events where id = pg_temp.ev(1)', '%can''t be deleted.', 'Or deleted');
select throws_like('update public.event_options set name = ''30 mi'' where id = pg_temp.ev(8)', '%can''t change.', 'Its distances are locked');
select throws_like('delete from public.event_options where id = pg_temp.ev(8)', '%can''t change.', 'And can''t be removed');
select throws_like('update public.pace_groups set name = ''B'' where id = pg_temp.ev(9)', '%can''t change.', 'So are its pace groups');
select throws_like('insert into public.pace_groups (event_id, name) values (pg_temp.ev(1), ''C'')', '%can''t change.', 'With none added');

select is((lead_rating(pg_temp.who(2))->>'stars')::numeric, 5.0, 'The lead has a rating');
select lives_ok('update public.pace_groups set lead_id = pg_temp.who(3) where id = pg_temp.ev(9)', 'Who led can be corrected');
select is(lead_rating(pg_temp.who(2)), null, 'Then the rating of whoever was listed by mistake stops counting');
select is((select response from public.rsvps where event_id = pg_temp.ev(1) and member_id = pg_temp.who(3)), 'going', 'And whoever did lead is on the list');

select admin_update_past_event(pg_temp.ev(1), ' Better title ', 'What a day', jsonb_build_array(
  jsonb_build_object('id', pg_temp.ev(7), 'label', 'Results', 'url', 'https://example.com/results'),
  jsonb_build_object('id', '', 'label', 'Photos', 'url', 'https://example.com/photos')));
select is((select title || ': ' || description from public.events where id = pg_temp.ev(1)), 'Better title: What a day', 'The title and description can change');
select results_eq('select label from public.event_links where event_id = pg_temp.ev(1) order by sort', array['Results', 'Photos'], 'And the links');
select admin_update_past_event(pg_temp.ev(1), 'Better title', '', '[]');
select is_empty('select 1 from public.event_links where event_id = pg_temp.ev(1)', 'Which can be removed');
select throws_ok('select admin_update_past_event(pg_temp.ev(1), '' '', '''', ''[]'')', 'P0001', 'Please enter a title.', 'It keeps a title');

select throws_like('update public.events set starts_at = now() - interval ''9 days'', ends_at = null where id = pg_temp.ev(3)', 'That date has already passed.%', 'A coming event can''t be moved into the past');
select lives_ok('update public.events set location_name = ''Elsewhere'' where id = pg_temp.ev(2)', 'An event added after it was over can still be corrected');
select lives_ok('delete from public.events where id = pg_temp.ev(2)', 'Or deleted');

select pg_temp.become(2);
select throws_ok('select admin_update_past_event(pg_temp.ev(1), ''Mine'', '''', ''[]'')', '42501', 'Only admins and event managers can change events.', 'Members can''t change it');
reset role;
select set_config('request.jwt.claims', '', true);
select lives_ok('update public.events set location_name = ''From OBRA'' where id = pg_temp.ev(1)', 'The nightly sync isn''t held back');

select * from finish();
rollback;
