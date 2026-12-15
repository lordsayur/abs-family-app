-- Whether a member has passed away; living members only count towards ages and birthdays.
alter table public.family_members add column deceased boolean not null default false;
