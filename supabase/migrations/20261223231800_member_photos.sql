-- Profile photos.
--
-- Access rules, in plain words:
-- * Photos are private: only signed-in members can see them.
-- * Members can add and delete only their own photo. Each member's photos are
--   kept in a folder named after their member id.

alter table public.members
  add column avatar_path text,
  add constraint members_avatar_path_own_folder
    check (avatar_path ~ ('^' || id::text || '/[0-9a-f-]{36}$'));

comment on column public.members.avatar_path is
  'Where the member''s photo is in the avatars storage bucket. Empty means show initials.';

grant select (avatar_path), update (avatar_path) on public.members to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 512000, array['image/jpeg']);

create policy "Members can see member photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (select public.is_member()));

create policy "Members can add their own photo"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (select public.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Members can delete their own photo"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (select public.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
