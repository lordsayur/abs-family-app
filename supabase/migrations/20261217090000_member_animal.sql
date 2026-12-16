-- Pets etc. can be added to the tree but are left out of statistics.
alter table public.family_members add column animal boolean not null default false, add column animal_type text;
