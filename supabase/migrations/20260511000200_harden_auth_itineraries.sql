create index if not exists ai_generations_itinerary_id_idx on public.ai_generations(itinerary_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.handle_new_user_profile() from public, anon, authenticated;

drop policy if exists "profiles are readable by owner" on public.profiles;
drop policy if exists "profiles are insertable by owner" on public.profiles;
drop policy if exists "profiles are updatable by owner" on public.profiles;
drop policy if exists "itineraries are readable by owner or public" on public.itineraries;
drop policy if exists "itineraries are insertable by owner" on public.itineraries;
drop policy if exists "itineraries are updatable by owner" on public.itineraries;
drop policy if exists "itineraries are deletable by owner" on public.itineraries;
drop policy if exists "days are readable for owned or public itineraries" on public.itinerary_days;
drop policy if exists "days are insertable by itinerary owner" on public.itinerary_days;
drop policy if exists "days are updatable by itinerary owner" on public.itinerary_days;
drop policy if exists "days are deletable by itinerary owner" on public.itinerary_days;
drop policy if exists "activities are readable for owned or public itineraries" on public.activities;
drop policy if exists "activities are insertable by itinerary owner" on public.activities;
drop policy if exists "activities are updatable by itinerary owner" on public.activities;
drop policy if exists "activities are deletable by itinerary owner" on public.activities;
drop policy if exists "ai generations are readable by owner" on public.ai_generations;
drop policy if exists "ai generations are insertable by owner" on public.ai_generations;

create policy "profiles are readable by owner"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "profiles are insertable by owner"
on public.profiles for insert
to authenticated
with check (id = (select auth.uid()));

create policy "profiles are updatable by owner"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "itineraries are readable by owner or public"
on public.itineraries for select
to anon, authenticated
using (is_public or owner_id = (select auth.uid()));

create policy "itineraries are insertable by owner"
on public.itineraries for insert
to authenticated
with check (owner_id = (select auth.uid()));

create policy "itineraries are updatable by owner"
on public.itineraries for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "itineraries are deletable by owner"
on public.itineraries for delete
to authenticated
using (owner_id = (select auth.uid()));

create policy "days are readable for owned or public itineraries"
on public.itinerary_days for select
to anon, authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and (itineraries.is_public or itineraries.owner_id = (select auth.uid()))
  )
);

create policy "days are insertable by itinerary owner"
on public.itinerary_days for insert
to authenticated
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and itineraries.owner_id = (select auth.uid())
  )
);

create policy "days are updatable by itinerary owner"
on public.itinerary_days for update
to authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and itineraries.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and itineraries.owner_id = (select auth.uid())
  )
);

create policy "days are deletable by itinerary owner"
on public.itinerary_days for delete
to authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = itinerary_days.itinerary_id
    and itineraries.owner_id = (select auth.uid())
  )
);

create policy "activities are readable for owned or public itineraries"
on public.activities for select
to anon, authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and (itineraries.is_public or itineraries.owner_id = (select auth.uid()))
  )
);

create policy "activities are insertable by itinerary owner"
on public.activities for insert
to authenticated
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and itineraries.owner_id = (select auth.uid())
  )
);

create policy "activities are updatable by itinerary owner"
on public.activities for update
to authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and itineraries.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and itineraries.owner_id = (select auth.uid())
  )
);

create policy "activities are deletable by itinerary owner"
on public.activities for delete
to authenticated
using (
  exists (
    select 1 from public.itineraries
    where itineraries.id = activities.itinerary_id
    and itineraries.owner_id = (select auth.uid())
  )
);

create policy "ai generations are readable by owner"
on public.ai_generations for select
to authenticated
using (user_id = (select auth.uid()));

create policy "ai generations are insertable by owner"
on public.ai_generations for insert
to authenticated
with check (user_id = (select auth.uid()));
