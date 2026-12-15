-- TEMPORARY: no login yet, so anyone with the app's publishable key can read and edit the tree.
-- Tighten this (drop these policies and the anon grant) when sign-in comes back.
grant select, insert, update on public.family_members to anon;
create policy "family members read (anon)" on public.family_members for select to anon using (true);
create policy "family members insert (anon)" on public.family_members for insert to anon with check (true);
create policy "family members update (anon)" on public.family_members for update to anon using (true) with check (true);
-- still no delete (removals are soft) and the root couple stays protected by the trigger
