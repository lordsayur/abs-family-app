-- Family tree members. One shared tree; sync is per-row last-write-wins on updated_at.
create table public.family_members (
  id uuid primary key,
  name text not null check (length(btrim(name)) > 0),
  gender text check (gender in ('male', 'female')),
  birth_date date,
  father_id uuid references public.family_members (id),
  mother_id uuid references public.family_members (id),
  -- marriages are mirrored on both partners; men: up to 4 active wives, women: 1 active husband
  spouse_ids uuid[] not null default '{}',
  ex_spouse_ids uuid[] not null default '{}',
  -- set by the client so offline edits keep their own time; the newer row wins on sync
  updated_at timestamptz not null default now(),
  -- soft delete so other devices learn about removals
  deleted_at timestamptz,
  constraint max_active_wives check (gender is distinct from 'male' or cardinality(spouse_ids) <= 4),
  constraint one_active_husband check (gender is distinct from 'female' or cardinality(spouse_ids) <= 1)
);

create index family_members_updated_at_idx on public.family_members (updated_at);

-- Only signed-in family members (accounts are created by an admin; signup is disabled).
alter table public.family_members enable row level security;
create policy "family members read" on public.family_members for select to authenticated using (true);
create policy "family members insert" on public.family_members for insert to authenticated with check (true);
create policy "family members update" on public.family_members for update to authenticated using (true) with check (true);
-- no delete policy: removals are soft (deleted_at)

-- The root couple anchors the tree and cannot be removed.
create function public.protect_root() returns trigger language plpgsql as $$
begin
  if new.deleted_at is not null and new.id in ('3f6c1a52-8d0e-4b7a-9c11-5a2e7d4b6f01', '7b9e2d84-1c35-4f6a-8e02-6d3a9c5e1b02') then
    raise exception 'The root couple cannot be deleted';
  end if;
  return new;
end $$;
create trigger protect_root before insert or update on public.family_members
  for each row execute function public.protect_root();
