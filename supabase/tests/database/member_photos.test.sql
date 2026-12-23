-- Checks who can see, add and change profile photos (see the member_photos migration).
-- Run with: npx supabase test db
-- Everything happens inside a transaction that is rolled back.

begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(10);

-- Made-up people (never real members)
insert into public.invites (email, full_name, role) values
  ('kai@example.com', 'Kai Photo', 'member'),
  ('jo@example.com', 'Jo Other', 'member'),
  ('gone@example.com', 'Gone Member', 'member');
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000f1', 'kai@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f2', 'jo@example.com', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f3', 'gone@example.com', 'authenticated', 'authenticated');
update public.members set removed_at = now() where id = '00000000-0000-0000-0000-0000000000f3';

select is((select public from storage.buckets where id = 'avatars'), false, 'the photo store is private');

-- Kai
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000f1/00000000-0000-0000-0000-00000000aaaa')$$,
  'members can add their own photo');
select lives_ok(
  $$update public.members set avatar_path = '00000000-0000-0000-0000-0000000000f1/00000000-0000-0000-0000-00000000aaaa' where id = '00000000-0000-0000-0000-0000000000f1'$$,
  'members can use their own photo');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000f2/00000000-0000-0000-0000-00000000bbbb')$$,
  '42501', null, 'members cannot add a photo for someone else');
select throws_ok(
  $$update public.members set avatar_path = '00000000-0000-0000-0000-0000000000f2/00000000-0000-0000-0000-00000000bbbb' where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '23514', null, 'a member''s photo must be in their own folder');

-- Jo
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like '%aaaa'), 1,
  'members can see each other''s photos');
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'avatars' and name like '%aaaa';
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like '%aaaa'), 1,
  'members cannot delete someone else''s photo');

-- A removed member
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f3","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0, 'removed members see no photos');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000000f3/00000000-0000-0000-0000-00000000cccc')$$,
  '42501', null, 'removed members cannot add photos');

-- Signed out
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0, 'signed-out visitors see no photos');

select * from finish();
rollback;
