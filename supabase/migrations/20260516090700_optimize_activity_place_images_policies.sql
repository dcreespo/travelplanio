drop policy if exists "Owners can read activity place images" on public.activity_place_images;
drop policy if exists "Public can read shared activity place images" on public.activity_place_images;
drop policy if exists "Visible activity place images can be read" on public.activity_place_images;
drop policy if exists "Owners can insert activity place images" on public.activity_place_images;
drop policy if exists "Owners can update activity place images" on public.activity_place_images;
drop policy if exists "Owners can delete activity place images" on public.activity_place_images;

create policy "Visible activity place images can be read"
on public.activity_place_images
for select
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activity_place_images.itinerary_id
      and (itineraries.is_public = true or itineraries.owner_id = (select auth.uid()))
  )
);

create policy "Owners can insert activity place images"
on public.activity_place_images
for insert
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activity_place_images.itinerary_id
      and itineraries.owner_id = (select auth.uid())
  )
);

create policy "Owners can update activity place images"
on public.activity_place_images
for update
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activity_place_images.itinerary_id
      and itineraries.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activity_place_images.itinerary_id
      and itineraries.owner_id = (select auth.uid())
  )
);

create policy "Owners can delete activity place images"
on public.activity_place_images
for delete
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activity_place_images.itinerary_id
      and itineraries.owner_id = (select auth.uid())
  )
);
