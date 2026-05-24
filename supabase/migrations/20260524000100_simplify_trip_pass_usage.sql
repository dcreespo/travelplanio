delete from public.trip_passes
where itinerary_id is null
  and status = 'pending';

drop index if exists public.trip_passes_pending_per_user_idx;
drop index if exists public.trip_passes_user_pending_idx;

alter table public.trip_passes
  drop constraint if exists trip_passes_status_check;

alter table public.trip_passes
  add constraint trip_passes_status_check
  check (status in ('active', 'refunded', 'revoked'));

alter table public.trip_passes
  drop constraint if exists trip_passes_purchase_source_check;

update public.trip_passes
set purchase_source = 'existing_itinerary'
where purchase_source is distinct from 'existing_itinerary';

alter table public.trip_passes
  add constraint trip_passes_purchase_source_check
  check (purchase_source is null or purchase_source = 'existing_itinerary');

alter table public.trip_passes
  alter column itinerary_id set not null;

drop index if exists public.trip_passes_unique_user_itinerary_idx;

alter table public.trip_passes
  drop constraint if exists trip_passes_unique_user_itinerary;

alter table public.trip_passes
  add constraint trip_passes_unique_user_itinerary unique (user_id, itinerary_id);

update public.usage_events
set event_type = 'ai_edit'
where event_type = 'smart_ai_edit';

update public.usage_events
set event_type = 'ai_trip_generation'
where event_type = 'full_trip_recreation';

alter table public.usage_events
  drop constraint if exists usage_events_event_type_check;

alter table public.usage_events
  add constraint usage_events_event_type_check
  check (event_type in ('ai_trip_generation', 'ai_edit'));
