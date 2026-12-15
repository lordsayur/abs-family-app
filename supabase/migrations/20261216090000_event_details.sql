-- Rich-text details (sanitised HTML) for an event, with pictures stored in a public bucket.
alter table public.events add column details text check (details is null or length(details) <= 50000);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-images', 'event-images', true, 2097152, array['image/jpeg']);

-- TEMPORARY, like member-photos: no login yet, so anyone with the app's publishable key can add pictures.
-- Public to read; every upload has a new name and the app never deletes old ones.
create policy "event images upload" on storage.objects for insert to anon, authenticated with check (bucket_id = 'event-images');
