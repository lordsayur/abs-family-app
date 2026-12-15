-- A member's number within the family (1, 2, 3, …).
alter table public.family_members add column position integer check (position is null or position > 0);
