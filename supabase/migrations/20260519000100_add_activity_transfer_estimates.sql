create table if not exists public.activity_transfer_estimates (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  day_id uuid not null references public.itinerary_days(id) on delete cascade,
  from_activity_id uuid not null references public.activities(id) on delete cascade,
  to_activity_id uuid not null references public.activities(id) on delete cascade,
  travel_mode text not null default 'walking',
  duration_seconds integer not null,
  distance_meters integer,
  provider text not null default 'google_routes',
  provider_payload jsonb,
  calculated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activity_transfer_estimates_mode_check check (travel_mode in ('walking', 'transit', 'driving')),
  constraint activity_transfer_estimates_duration_positive check (duration_seconds > 0),
  constraint activity_transfer_estimates_distance_nonnegative check (distance_meters is null or distance_meters >= 0),
  constraint activity_transfer_estimates_distinct_activities check (from_activity_id <> to_activity_id)
);

create unique index if not exists activity_transfer_estimates_pair_unique
on public.activity_transfer_estimates(itinerary_id, day_id, from_activity_id, to_activity_id);

create index if not exists activity_transfer_estimates_itinerary_id_idx
on public.activity_transfer_estimates(itinerary_id);

create index if not exists activity_transfer_estimates_day_id_idx
on public.activity_transfer_estimates(day_id);

drop trigger if exists activity_transfer_estimates_set_updated_at on public.activity_transfer_estimates;
create trigger activity_transfer_estimates_set_updated_at
before update on public.activity_transfer_estimates
for each row execute function public.set_updated_at();

alter table public.activity_transfer_estimates enable row level security;

drop policy if exists "transfer estimates are readable for owned or public itineraries" on public.activity_transfer_estimates;
create policy "transfer estimates are readable for owned or public itineraries"
on public.activity_transfer_estimates for select
using (
  exists (
    select 1
    from public.itineraries
    where itineraries.id = activity_transfer_estimates.itinerary_id
      and (itineraries.owner_id = auth.uid() or itineraries.is_public = true)
  )
);

drop policy if exists "transfer estimates are insertable by itinerary owner" on public.activity_transfer_estimates;
create policy "transfer estimates are insertable by itinerary owner"
on public.activity_transfer_estimates for insert
with check (
  exists (
    select 1
    from public.itineraries
    where itineraries.id = activity_transfer_estimates.itinerary_id
      and itineraries.owner_id = auth.uid()
  )
);

drop policy if exists "transfer estimates are updatable by itinerary owner" on public.activity_transfer_estimates;
create policy "transfer estimates are updatable by itinerary owner"
on public.activity_transfer_estimates for update
using (
  exists (
    select 1
    from public.itineraries
    where itineraries.id = activity_transfer_estimates.itinerary_id
      and itineraries.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.itineraries
    where itineraries.id = activity_transfer_estimates.itinerary_id
      and itineraries.owner_id = auth.uid()
  )
);

drop policy if exists "transfer estimates are deletable by itinerary owner" on public.activity_transfer_estimates;
create policy "transfer estimates are deletable by itinerary owner"
on public.activity_transfer_estimates for delete
using (
  exists (
    select 1
    from public.itineraries
    where itineraries.id = activity_transfer_estimates.itinerary_id
      and itineraries.owner_id = auth.uid()
  )
);

grant select on public.activity_transfer_estimates to anon, authenticated;
grant insert, update, delete on public.activity_transfer_estimates to authenticated;
