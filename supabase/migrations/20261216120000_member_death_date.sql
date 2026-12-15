-- Date of death, only for deceased members.
alter table public.family_members add column death_date date,
  add constraint death_date_needs_deceased check (death_date is null or deceased);
