create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,30}$'),
  constraint profiles_display_name_length check (char_length(display_name) between 1 and 80)
);

create table if not exists public.itineraries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  destination text not null,
  start_date date,
  end_date date,
  locale text not null default 'en',
  is_public boolean not null default false,
  is_favorite boolean not null default false,
  ai_model text,
  prompt_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint itineraries_locale_check check (locale in ('en', 'es')),
  constraint itineraries_date_order check (start_date is null or end_date is null or start_date <= end_date)
);

create table if not exists public.itinerary_days (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  day_number integer not null,
  date date,
  title text,
  summary text,
  sort_order integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (itinerary_id, day_number),
  constraint itinerary_days_day_number_positive check (day_number > 0),
  constraint itinerary_days_sort_order_nonnegative check (sort_order >= 0)
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  day_id uuid not null references public.itinerary_days(id) on delete cascade,
  activity_type text not null,
  time_slot text not null,
  title text not null,
  description text,
  notes text,
  place_name text,
  address text,
  latitude double precision,
  longitude double precision,
  google_place_id text,
  provider_payload jsonb,
  estimated_duration_minutes integer,
  sort_order integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint activities_activity_type_check check (activity_type in ('activity', 'meal')),
  constraint activities_time_slot_check check (time_slot in ('morning', 'lunch', 'afternoon', 'dinner')),
  constraint activities_latitude_check check (latitude is null or latitude between -90 and 90),
  constraint activities_longitude_check check (longitude is null or longitude between -180 and 180),
  constraint activities_duration_positive check (estimated_duration_minutes is null or estimated_duration_minutes > 0),
  constraint activities_sort_order_nonnegative check (sort_order >= 0)
);

create table if not exists public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  itinerary_id uuid references public.itineraries(id) on delete set null,
  status text not null,
  model text not null,
  prompt_version text not null,
  destination text not null,
  start_date date,
  end_date date,
  validation_error text,
  created_at timestamptz not null default now(),
  constraint ai_generations_status_check check (status in ('started', 'succeeded', 'failed')),
  constraint ai_generations_date_order check (start_date is null or end_date is null or start_date <= end_date)
);

create index if not exists itineraries_owner_id_idx on public.itineraries(owner_id);
create index if not exists itineraries_public_idx on public.itineraries(id) where is_public = true;
create index if not exists itineraries_owner_favorite_idx on public.itineraries(owner_id, is_favorite);
create index if not exists itinerary_days_itinerary_id_sort_order_idx on public.itinerary_days(itinerary_id, sort_order);
create index if not exists activities_itinerary_id_idx on public.activities(itinerary_id);
create index if not exists activities_day_id_sort_order_idx on public.activities(day_id, sort_order);
create index if not exists ai_generations_user_id_created_at_idx on public.ai_generations(user_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  requested_username text;
  requested_display_name text;
begin
  requested_username := lower(coalesce(new.raw_user_meta_data ->> 'username', 'user_' || replace(new.id::text, '-', '')));
  requested_display_name := coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), requested_username);

  insert into public.profiles (id, username, display_name)
  values (new.id, requested_username, requested_display_name);

  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger itineraries_set_updated_at
before update on public.itineraries
for each row execute function public.set_updated_at();

create trigger itinerary_days_set_updated_at
before update on public.itinerary_days
for each row execute function public.set_updated_at();

create trigger activities_set_updated_at
before update on public.activities
for each row execute function public.set_updated_at();

create trigger on_auth_user_created_create_profile
after insert on auth.users
for each row execute function public.handle_new_user_profile();

alter table public.profiles enable row level security;
alter table public.itineraries enable row level security;
alter table public.itinerary_days enable row level security;
alter table public.activities enable row level security;
alter table public.ai_generations enable row level security;

create policy "profiles are readable by owner"
on public.profiles for select
to authenticated
using (id = auth.uid());

create policy "profiles are insertable by owner"
on public.profiles for insert
to authenticated
with check (id = auth.uid());

create policy "profiles are updatable by owner"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "itineraries are readable by owner or public"
on public.itineraries for select
to anon, authenticated
using (is_public or owner_id = auth.uid());

create policy "itineraries are insertable by owner"
on public.itineraries for insert
to authenticated
with check (owner_id = auth.uid());

create policy "itineraries are updatable by owner"
on public.itineraries for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy "itineraries are deletable by owner"
on public.itineraries for delete
to authenticated
using (owner_id = auth.uid());

create policy "days are readable for owned or public itineraries"
on public.itinerary_days for select
to anon, authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and (itineraries.is_public or itineraries.owner_id = auth.uid())
  )
);

create policy "days are insertable by itinerary owner"
on public.itinerary_days for insert
to authenticated
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and itineraries.owner_id = auth.uid()
  )
);

create policy "days are updatable by itinerary owner"
on public.itinerary_days for update
to authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and itineraries.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and itineraries.owner_id = auth.uid()
  )
);

create policy "days are deletable by itinerary owner"
on public.itinerary_days for delete
to authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and itineraries.owner_id = auth.uid()
  )
);

create policy "activities are readable for owned or public itineraries"
on public.activities for select
to anon, authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and (itineraries.is_public or itineraries.owner_id = auth.uid())
  )
);

create policy "activities are insertable by itinerary owner"
on public.activities for insert
to authenticated
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and itineraries.owner_id = auth.uid()
  )
);

create policy "activities are updatable by itinerary owner"
on public.activities for update
to authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and itineraries.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and itineraries.owner_id = auth.uid()
  )
);

create policy "activities are deletable by itinerary owner"
on public.activities for delete
to authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and itineraries.owner_id = auth.uid()
  )
);

create policy "ai generations are readable by owner"
on public.ai_generations for select
to authenticated
using (user_id = auth.uid());

create policy "ai generations are insertable by owner"
on public.ai_generations for insert
to authenticated
with check (user_id = auth.uid());
