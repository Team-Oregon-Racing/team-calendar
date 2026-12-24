-- Logos for organizers.
--
-- Access rules, in plain words:
-- * Logos are private: only signed-in members can see them.
-- * Only admins can add and delete them. Each organizer's logos are kept in a
--   folder named after the organizer's id.

alter table public.organizers
  add column logo_path text,
  add column logo_dark_path text,
  add constraint organizers_logo_own_folder check (logo_path ~ ('^' || id::text || '/[0-9a-f-]{36}$')),
  add constraint organizers_logo_dark_own_folder check (logo_dark_path ~ ('^' || id::text || '/[0-9a-f-]{36}$')),
  add constraint organizers_logo_dark_needs_logo check (logo_dark_path is null or logo_path is not null);

comment on column public.organizers.logo_path is
  'Where the logo is in the organizer-logos storage bucket. Empty means show only the name.';
comment on column public.organizers.logo_dark_path is
  'The version for dark mode, if there is one. Without it, the logo gets a white backing there.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('organizer-logos', 'organizer-logos', false, 512000, array['image/png']);

create policy "Members can see organizer logos"
  on storage.objects for select to authenticated
  using (bucket_id = 'organizer-logos' and (select public.is_member()));

create policy "Admins can add organizer logos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'organizer-logos' and (select public.is_admin()));

create policy "Admins can delete organizer logos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'organizer-logos' and (select public.is_admin()));
