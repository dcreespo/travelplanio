drop policy if exists "itineraries are readable by owner public or collaborator" on public.itineraries;
drop policy if exists "itineraries are readable by owner or public" on public.itineraries;

create policy "itineraries are readable by owner public or collaborator"
on public.itineraries for select
to anon, authenticated
using (
  is_public
  or owner_id = (select auth.uid())
  or public.is_itinerary_editor(id)
);
