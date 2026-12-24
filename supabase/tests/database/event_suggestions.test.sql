-- Checks who can suggest, see and decide on events, and Slack links
-- (see the event_suggestions migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(28);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member'),
  ('jo@example.com', 'Jo Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f2', 'jo@example.com', 'authenticated', 'authenticated');
delete from public.event_suggestions;
select set_config('test.events', (select count(*) from public.events where audience is distinct from 'admins')::text, true);

create function pg_temp.be(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000000' || who, 'role', 'authenticated')::text, true);
$$;

-- Signed out
set local role anon;
select throws_ok($$select * from public.event_suggestions$$, '42501', null, 'signed-out visitors cannot read suggestions');
select throws_ok($$select public.admin_decline_suggestion('00000000-0000-0000-0000-000000000001')$$, '42501', null, 'or decide on them');
reset role;

-- Kai suggests two events
set local role authenticated;
select pg_temp.be('f1');
select lives_ok($$insert into public.event_suggestions (form, note) values
  ('{"type":"ride","title":"Kai ride"}', 'Please!'), ('{"type":"ride","title":"Kai second"}', '')$$, 'members can suggest events');
select is((select count(*)::int from public.event_suggestions), 2, 'and see their own');
select is((select count(*)::int from public.events), current_setting('test.events')::int, 'nothing is added to the calendar');
select throws_ok($$insert into public.event_suggestions (form, member_id) values ('{"title":"x"}', '00000000-0000-0000-0000-0000000000f2')$$,
  '42501', null, 'members cannot suggest as someone else');
select throws_ok($$insert into public.event_suggestions (form, status) values ('{"title":"x"}', 'approved')$$,
  '42501', null, 'or add one already approved');
select throws_ok($$insert into public.event_suggestions (form) values ('{"title":"  "}')$$, '23514', null, 'a suggestion needs a title');
select lives_ok($$update public.event_suggestions set note = 'Pretty please' where form->>'title' = 'Kai ride'$$, 'members can change a waiting one');
select throws_ok($$update public.event_suggestions set status = 'approved', decided_at = now()$$, '42501', null, 'but not approve it');
select throws_ok($$select public.admin_approve_suggestion((select id from public.event_suggestions limit 1), '[{"type":"ride","title":"x","start_date":"2027-03-02"}]')$$,
  'P0001', 'Only admins can approve suggestions.', 'not even through the approve function');
select throws_ok($$select public.admin_decline_suggestion((select id from public.event_suggestions limit 1))$$,
  'P0001', 'Only admins can decline suggestions.', 'or the decline function');

-- Jo, another member
select pg_temp.be('f2');
select is((select count(*)::int from public.event_suggestions), 0, 'members cannot see each other''s suggestions');
delete from public.event_suggestions;
update public.event_suggestions set note = 'changed';

-- Amy, an admin
select pg_temp.be('e9');
select is((select count(*)::int from public.event_suggestions where note <> 'changed'), 2, 'admins see them all, untouched by others');
select throws_ok($$select public.admin_approve_suggestion((select id from public.event_suggestions where form->>'title' = 'Kai ride'), '[{"type":"race","title":"x","start_date":"2027-03-02","audience":"admins"}]')$$,
  '23514', null, 'an event that breaks the rules is not added');
select is((select count(*)::int from public.event_suggestions where status = 'waiting'), 2, 'and its suggestion keeps waiting');
select lives_ok($$select public.admin_approve_suggestion((select id from public.event_suggestions where form->>'title' = 'Kai ride'), '[{"type":"ride","title":"Kai ride","start_date":"2027-03-02","audience":"team"}]')$$,
  'admins can approve');
select is((select e.title from public.event_suggestions s join public.events e on e.id = s.event_id where s.status = 'approved'), 'Kai ride',
  'which adds the event and links to it');
select throws_ok($$select public.admin_approve_suggestion((select id from public.event_suggestions where status = 'approved'), '[{"type":"ride","title":"Kai ride","start_date":"2027-03-02"}]')$$,
  'P0001', 'This suggestion was already decided or withdrawn.', 'but only once');
select lives_ok($$select public.admin_decline_suggestion((select id from public.event_suggestions where status = 'waiting'), ' Already planned ')$$, 'admins can decline');

-- Kai again
select pg_temp.be('f1');
select is((select reply from public.event_suggestions where status = 'declined'), 'Already planned', 'the member sees the answer');
delete from public.event_suggestions;
select is((select count(*)::int from public.event_suggestions), 2, 'decided suggestions cannot be withdrawn');
insert into public.event_suggestions (form) values ('{"title":"Third"}');
delete from public.event_suggestions where form->>'title' = 'Third';
select is((select count(*)::int from public.event_suggestions), 2, 'waiting ones can');

-- Slack links
select lives_ok($$update public.members set slack_url = 'https://example.slack.com/team/U0123' where id = '00000000-0000-0000-0000-0000000000f1'$$,
  'members can add their Slack link');
select throws_ok($$update public.members set slack_url = 'https://slack.com.example.com/team/U0123' where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '23514', null, 'only to Slack');
select throws_ok($$update public.members set slack_url = 'javascript:alert(1)//.slack.com/x' where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '23514', null, 'and only a web address');
select pg_temp.be('f2');
update public.members set slack_url = null where id = '00000000-0000-0000-0000-0000000000f1';
select is((select slack_url from public.members where id = '00000000-0000-0000-0000-0000000000f1'), 'https://example.slack.com/team/U0123',
  'other members can see it but not change it');

-- A removed member
reset role;
select set_config('request.jwt.claims', '', true);
update public.members set removed_at = now() where id = '00000000-0000-0000-0000-0000000000f1';
set local role authenticated;
select pg_temp.be('f1');
select is((select count(*)::int from public.event_suggestions), 0, 'removed members lose access');

select * from finish();
rollback;
