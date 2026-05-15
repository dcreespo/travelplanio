alter table public.itineraries
add column if not exists is_favorite boolean not null default false;

create index if not exists itineraries_owner_favorite_idx
on public.itineraries(owner_id, is_favorite);
