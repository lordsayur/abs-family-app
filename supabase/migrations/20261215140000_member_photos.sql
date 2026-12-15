-- A photo per family member: the file lives in storage, its public address on the member row.
alter table public.family_members add column image_url text check (image_url is null or image_url ~* '^https?://');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-photos', 'member-photos', true, 524288, array['image/jpeg']);

-- TEMPORARY, like the tables: no login yet, so anyone with the app's publishable key can add photos.
-- Photos are public to read. Files are never overwritten (each upload has a new name) and the app does not delete old ones.
create policy "member photos upload" on storage.objects for insert to anon, authenticated with check (bucket_id = 'member-photos');
