-- Checks who can see, add and change organizers' logos (see the organizer_logos migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('amy@example.com', 'Amy Admin', 'admin'),
  ('kai@example.com', 'Kai Member', 'member'),
  ('gone@example.com', 'Gone Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e9', 'amy@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f3', 'gone@example.com', 'authenticated', 'authenticated');
update public.members set removed_at = now() where id = '00000000-0000-0000-0000-0000000000f3';
insert into public.organizers (id, name) values ('00000000-0000-0000-0000-00000000a001', 'Logo Test Club');

select is((select public from storage.buckets where id = 'organizer-logos'), false, 'the logo store is private');

-- Amy, an admin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('organizer-logos', '00000000-0000-0000-0000-00000000a001/00000000-0000-0000-0000-00000000aaaa')$$,
  'admins can add a logo');
select throws_ok(
  $$update public.organizers set logo_dark_path = id || '/00000000-0000-0000-0000-00000000aaaa' where id = '00000000-0000-0000-0000-00000000a001'$$,
  '23514', null, 'a dark version needs a logo first');
select lives_ok(
  $$update public.organizers set logo_path = id || '/00000000-0000-0000-0000-00000000aaaa' where id = '00000000-0000-0000-0000-00000000a001'$$,
  'admins can use a logo');
select throws_ok(
  $$update public.organizers set logo_path = '00000000-0000-0000-0000-00000000a002/00000000-0000-0000-0000-00000000aaaa' where id = '00000000-0000-0000-0000-00000000a001'$$,
  '23514', null, 'but only from the organizer''s own folder');

-- Kai, a member
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'organizer-logos' and name like '%aaaa'), 1, 'members can see logos');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('organizer-logos', '00000000-0000-0000-0000-00000000a001/00000000-0000-0000-0000-00000000bbbb')$$,
  '42501', null, 'members cannot add one');
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'organizer-logos' and name like '%aaaa';
select is((select count(*)::int from storage.objects where bucket_id = 'organizer-logos' and name like '%aaaa'), 1, 'or delete one');
update public.organizers set logo_path = null where id = '00000000-0000-0000-0000-00000000a001';
select isnt((select logo_path from public.organizers where id = '00000000-0000-0000-0000-00000000a001'), null, 'or take one off an organizer');

-- A removed member
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f3","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'organizer-logos'), 0, 'removed members see no logos');

-- Signed out
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'organizer-logos'), 0, 'signed-out visitors see no logos');

-- Amy again
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
delete from storage.objects where bucket_id = 'organizer-logos' and name like '%aaaa';
select is((select count(*)::int from storage.objects where bucket_id = 'organizer-logos' and name like '%aaaa'), 0, 'admins can delete a logo');

select * from finish();
rollback;
