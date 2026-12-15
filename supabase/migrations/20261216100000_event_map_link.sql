-- A map location link (e.g. Google Maps) for an event's place.
alter table public.events add column map_link text check (map_link is null or map_link ~* '^https?://');
