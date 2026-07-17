alter table public.itineraries
  add column if not exists destination_google_place_id text,
  add column if not exists destination_kind text not null default 'unknown',
  add column if not exists planning_mode text not null default 'single_base',
  add column if not exists destination_latitude double precision,
  add column if not exists destination_longitude double precision,
  add column if not exists destination_viewport jsonb;

alter table public.itineraries
  drop constraint if exists itineraries_destination_kind_check,
  add constraint itineraries_destination_kind_check check (destination_kind in ('city', 'region', 'country', 'unknown')),
  drop constraint if exists itineraries_planning_mode_check,
  add constraint itineraries_planning_mode_check check (planning_mode in ('single_base', 'multi_base')),
  drop constraint if exists itineraries_destination_latitude_check,
  add constraint itineraries_destination_latitude_check check (destination_latitude is null or destination_latitude between -90 and 90),
  drop constraint if exists itineraries_destination_longitude_check,
  add constraint itineraries_destination_longitude_check check (destination_longitude is null or destination_longitude between -180 and 180);

create table if not exists public.itinerary_bases (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  label text not null,
  formatted_address text,
  google_place_id text,
  place_kind text not null default 'unknown',
  latitude double precision,
  longitude double precision,
  viewport jsonb,
  sort_order integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint itinerary_bases_place_kind_check check (place_kind in ('city', 'unknown')),
  constraint itinerary_bases_latitude_check check (latitude is null or latitude between -90 and 90),
  constraint itinerary_bases_longitude_check check (longitude is null or longitude between -180 and 180),
  constraint itinerary_bases_sort_order_check check (sort_order >= 0),
  constraint itinerary_bases_unique_order unique (itinerary_id, sort_order),
  constraint itinerary_bases_unique_google_place unique (itinerary_id, google_place_id)
);

alter table public.itinerary_days
  add column if not exists base_id uuid references public.itinerary_bases(id) on delete set null;

create table if not exists public.itinerary_transfers (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  day_id uuid not null references public.itinerary_days(id) on delete cascade,
  from_base_id uuid not null references public.itinerary_bases(id) on delete cascade,
  to_base_id uuid not null references public.itinerary_bases(id) on delete cascade,
  transport_mode text not null default 'other',
  estimated_duration_minutes integer,
  summary text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint itinerary_transfers_mode_check check (transport_mode in ('train', 'driving', 'flight', 'ferry', 'bus', 'other')),
  constraint itinerary_transfers_duration_check check (estimated_duration_minutes is null or estimated_duration_minutes between 15 and 1440),
  constraint itinerary_transfers_sort_order_check check (sort_order >= 0),
  constraint itinerary_transfers_distinct_bases check (from_base_id <> to_base_id),
  constraint itinerary_transfers_unique_day_order unique (day_id, sort_order)
);

create index if not exists itinerary_bases_itinerary_sort_idx on public.itinerary_bases(itinerary_id, sort_order);
create index if not exists itinerary_days_base_idx on public.itinerary_days(base_id);
create index if not exists itinerary_transfers_itinerary_day_idx on public.itinerary_transfers(itinerary_id, day_id, sort_order);

drop trigger if exists itinerary_bases_set_updated_at on public.itinerary_bases;
create trigger itinerary_bases_set_updated_at
before update on public.itinerary_bases
for each row execute function public.set_updated_at();

drop trigger if exists itinerary_transfers_set_updated_at on public.itinerary_transfers;
create trigger itinerary_transfers_set_updated_at
before update on public.itinerary_transfers
for each row execute function public.set_updated_at();

create or replace function public.validate_itinerary_day_base()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.base_id is not null and not exists (
    select 1 from public.itinerary_bases b where b.id = new.base_id and b.itinerary_id = new.itinerary_id
  ) then
    raise exception 'The itinerary day base must belong to the same itinerary.';
  end if;

  return new;
end;
$$;

create or replace function public.validate_itinerary_transfer_links()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    not exists (select 1 from public.itinerary_days d where d.id = new.day_id and d.itinerary_id = new.itinerary_id)
    or not exists (select 1 from public.itinerary_bases b where b.id = new.from_base_id and b.itinerary_id = new.itinerary_id)
    or not exists (select 1 from public.itinerary_bases b where b.id = new.to_base_id and b.itinerary_id = new.itinerary_id)
  ) then
    raise exception 'Transfer day and bases must belong to the same itinerary.';
  end if;

  return new;
end;
$$;

drop trigger if exists itinerary_days_validate_base on public.itinerary_days;
create trigger itinerary_days_validate_base
before insert or update of base_id, itinerary_id on public.itinerary_days
for each row execute function public.validate_itinerary_day_base();

drop trigger if exists itinerary_transfers_validate_links on public.itinerary_transfers;
create trigger itinerary_transfers_validate_links
before insert or update on public.itinerary_transfers
for each row execute function public.validate_itinerary_transfer_links();

insert into public.itinerary_bases (itinerary_id, label, place_kind, sort_order)
select i.id, i.destination, 'unknown', 0
from public.itineraries i
where not exists (
  select 1 from public.itinerary_bases b where b.itinerary_id = i.id
);

update public.itinerary_days d
set base_id = b.id
from public.itinerary_bases b
where b.itinerary_id = d.itinerary_id
  and b.sort_order = 0
  and d.base_id is null;

create or replace function public.prevent_persisted_itinerary_base_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_itinerary_id uuid;
begin
  target_itinerary_id := case when tg_op = 'DELETE' then old.itinerary_id else new.itinerary_id end;

  if exists (select 1 from public.itineraries i where i.id = target_itinerary_id)
    and exists (select 1 from public.itinerary_days d where d.itinerary_id = target_itinerary_id) then
    raise exception 'Itinerary bases cannot be changed after itinerary days have been created.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists itinerary_bases_prevent_persisted_changes on public.itinerary_bases;
create trigger itinerary_bases_prevent_persisted_changes
before insert or update or delete on public.itinerary_bases
for each row execute function public.prevent_persisted_itinerary_base_changes();

create or replace function public.prevent_collaborator_owner_field_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.owner_id <> (select auth.uid()) then
    if new.owner_id is distinct from old.owner_id
      or new.destination is distinct from old.destination
      or new.destination_google_place_id is distinct from old.destination_google_place_id
      or new.destination_kind is distinct from old.destination_kind
      or new.planning_mode is distinct from old.planning_mode
      or new.destination_latitude is distinct from old.destination_latitude
      or new.destination_longitude is distinct from old.destination_longitude
      or new.destination_viewport is distinct from old.destination_viewport
      or new.start_date is distinct from old.start_date
      or new.end_date is distinct from old.end_date
      or new.locale is distinct from old.locale
      or new.is_public is distinct from old.is_public
      or new.is_favorite is distinct from old.is_favorite then
      raise exception 'Only the itinerary owner can change owner-only itinerary fields.';
    end if;
  end if;

  return new;
end;
$$;

alter table public.itinerary_bases enable row level security;
alter table public.itinerary_transfers enable row level security;

create policy "bases are readable for visible itineraries"
on public.itinerary_bases for select
to anon, authenticated
using (public.can_view_itinerary(itinerary_id));

create policy "owners can insert itinerary bases"
on public.itinerary_bases for insert
to authenticated
with check (public.is_itinerary_owner(itinerary_id));

create policy "owners can update itinerary bases"
on public.itinerary_bases for update
to authenticated
using (public.is_itinerary_owner(itinerary_id))
with check (public.is_itinerary_owner(itinerary_id));

create policy "owners can delete itinerary bases"
on public.itinerary_bases for delete
to authenticated
using (public.is_itinerary_owner(itinerary_id));

create policy "transfers are readable for visible itineraries"
on public.itinerary_transfers for select
to anon, authenticated
using (public.can_view_itinerary(itinerary_id));

create policy "editors can insert itinerary transfers"
on public.itinerary_transfers for insert
to authenticated
with check (public.can_edit_itinerary(itinerary_id));

create policy "editors can update itinerary transfers"
on public.itinerary_transfers for update
to authenticated
using (public.can_edit_itinerary(itinerary_id))
with check (public.can_edit_itinerary(itinerary_id));

create policy "editors can delete itinerary transfers"
on public.itinerary_transfers for delete
to authenticated
using (public.can_edit_itinerary(itinerary_id));

grant select on public.itinerary_bases, public.itinerary_transfers to anon;
grant select, insert, update, delete on public.itinerary_bases, public.itinerary_transfers to authenticated;

revoke execute on function public.validate_itinerary_day_base() from public;
revoke execute on function public.validate_itinerary_transfer_links() from public;
revoke execute on function public.prevent_persisted_itinerary_base_changes() from public;
