-- Events are stored online so they can be added, edited and deleted in the app.
create table public.events (
  id text primary key default gen_random_uuid()::text,
  name text not null check (length(btrim(name)) > 0),
  date date not null,
  place text,
  link text check (link is null or link ~* '^https?://'),
  start_time time,
  end_time time,
  updated_at timestamptz not null default now(),
  check (end_time is null or (start_time is not null and end_time > start_time))
);

alter table public.events enable row level security;

-- TEMPORARY, like family_members: no login yet, so anyone with the app's publishable key can add, edit or delete events.
-- Tighten (drop the anon policy and grant) when sign-in comes back.
grant select, insert, update, delete on public.events to anon, authenticated;
create policy "events open access" on public.events for all to anon, authenticated using (true) with check (true);

-- The one event that used to be built into the app.
insert into public.events (id, name, date) values ('family-day-2026', 'Family Day 2026', '2026-12-25');

-- Replies belong to an event; deleting an event deletes its replies.
alter table public.event_rsvps
  add constraint event_rsvps_event_id_fkey foreign key (event_id) references public.events (id) on delete cascade;
