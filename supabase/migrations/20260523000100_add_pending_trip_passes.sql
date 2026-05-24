alter table public.trip_passes
  alter column itinerary_id drop not null;

alter table public.trip_passes
  add column if not exists purchase_source text,
  add column if not exists activated_at timestamptz;

update public.trip_passes
set
  purchase_source = coalesce(purchase_source, 'existing_itinerary'),
  activated_at = case
    when status = 'active' and itinerary_id is not null then coalesce(activated_at, purchased_at, created_at)
    else activated_at
  end
where purchase_source is null
   or (status = 'active' and itinerary_id is not null and activated_at is null);

alter table public.trip_passes
  drop constraint if exists trip_passes_status_check;

alter table public.trip_passes
  add constraint trip_passes_status_check
  check (status in ('pending', 'active', 'refunded', 'revoked'));

alter table public.trip_passes
  drop constraint if exists trip_passes_purchase_source_check;

alter table public.trip_passes
  add constraint trip_passes_purchase_source_check
  check (purchase_source is null or purchase_source in ('new_trip', 'existing_itinerary'));

alter table public.trip_passes
  drop constraint if exists trip_passes_unique_user_itinerary;

create unique index if not exists trip_passes_unique_user_itinerary_idx
on public.trip_passes(user_id, itinerary_id)
where itinerary_id is not null;

create index if not exists trip_passes_pending_per_user_idx
on public.trip_passes(user_id)
where itinerary_id is null and status = 'pending';

create index if not exists trip_passes_user_pending_idx
on public.trip_passes(user_id, status, created_at desc)
where itinerary_id is null;
