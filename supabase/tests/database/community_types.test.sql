-- Checks community event kinds and disciplines (see the community_types migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into public.invites (email, full_name, role) values ('ann@example.com', 'Ann Admin', 'admin');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000d9', 'ann@example.com', 'authenticated', 'authenticated');
create temporary table saved (id uuid);
grant all on saved to authenticated;

select is((select count(*)::int from public.disciplines where not for_community), 0,
  'Community events can use every discipline');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d9","role":"authenticated"}', true);

insert into saved select public.admin_save_event(
  '{"type":"community","title":"Test Clinic","start_date":"2027-03-02","community_type":"skills_clinic","website_url":"https://example.com"}');
select is((select community_type from public.events where id = (select id from saved)), 'skills_clinic',
  'A new event keeps its kind');
select is((select website_url from public.events where id = (select id from saved)), 'https://example.com',
  'The website is still saved');

select public.admin_save_event(jsonb_build_object('id', (select id from saved), 'type', 'community',
  'title', 'Test Clinic', 'start_date', '2027-03-02', 'community_type', ''));
select is((select community_type from public.events where id = (select id from saved)), null,
  'The kind can be cleared');

select throws_ok(
  $$ select public.admin_save_event('{"type":"community","title":"X","start_date":"2027-03-02","community_type":"nonsense"}') $$,
  '23514', null, 'Unknown kinds are refused');

reset role;
select * from finish();
rollback;
