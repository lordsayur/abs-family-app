-- New hosted projects don't grant table privileges to the API roles automatically.
-- Row Level Security (see previous migration) still decides which rows are visible.
revoke all on public.family_members from anon, authenticated;
grant select, insert, update on public.family_members to authenticated;
-- no delete: removals are soft (deleted_at)
