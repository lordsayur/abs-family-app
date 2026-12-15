-- One reply per family member per event. Events themselves are still defined in the app.
create table public.event_rsvps (
  event_id text not null,
  member_id uuid not null references public.family_members (id),
  status text not null check (status in ('going', 'maybe', 'not_going')),
  updated_at timestamptz not null default now(),
  primary key (event_id, member_id)
);

alter table public.event_rsvps enable row level security;

-- TEMPORARY, like family_members: no login yet, so anyone with the app's publishable key can reply, change or remove a reply.
-- Tighten (drop the anon policy and grant) when sign-in comes back.
grant select, insert, update, delete on public.event_rsvps to anon, authenticated;
create policy "rsvps open access" on public.event_rsvps for all to anon, authenticated using (true) with check (true);
