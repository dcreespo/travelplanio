create table if not exists public.activity_place_images (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  activity_id uuid not null references public.activities(id) on delete cascade,
  provider text not null check (provider in ('google_places', 'wikimedia', 'unsplash', 'local')),
  provider_photo_name text,
  provider_reference text,
  image_url text,
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  author_attributions jsonb,
  attribution_text text,
  attribution_html text,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activity_place_images_provider_reference_check check (provider <> 'google_places' or provider_photo_name is not null)
);

create unique index if not exists activity_place_images_activity_provider_unique on public.activity_place_images(activity_id, provider);
create index if not exists activity_place_images_itinerary_id_idx on public.activity_place_images(itinerary_id);
create index if not exists activity_place_images_provider_photo_name_idx on public.activity_place_images(provider_photo_name) where provider_photo_name is not null;

alter table public.activity_place_images enable row level security;

drop policy if exists "Visible activity place images can be read" on public.activity_place_images;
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

drop policy if exists "Owners can insert activity place images" on public.activity_place_images;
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

drop policy if exists "Owners can update activity place images" on public.activity_place_images;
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

drop policy if exists "Owners can delete activity place images" on public.activity_place_images;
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
