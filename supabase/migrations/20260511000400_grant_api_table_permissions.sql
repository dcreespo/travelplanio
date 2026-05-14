grant usage on schema public to anon, authenticated;

grant select on public.itineraries to anon, authenticated;
grant select on public.itinerary_days to anon, authenticated;
grant select on public.activities to anon, authenticated;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.itineraries to authenticated;
grant select, insert, update, delete on public.itinerary_days to authenticated;
grant select, insert, update, delete on public.activities to authenticated;
grant select, insert, update on public.ai_generations to authenticated;

create policy "ai generations are updatable by owner"
on public.ai_generations for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
