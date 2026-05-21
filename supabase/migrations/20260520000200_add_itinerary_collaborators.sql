create table if not exists public.itinerary_collaborators (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'editor',
  invited_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint itinerary_collaborators_role_check check (role in ('editor')),
  constraint itinerary_collaborators_unique_user unique (itinerary_id, user_id)
);

create index if not exists itinerary_collaborators_user_created_idx
on public.itinerary_collaborators(user_id, created_at desc);

create index if not exists itinerary_collaborators_itinerary_idx
on public.itinerary_collaborators(itinerary_id);

drop trigger if exists itinerary_collaborators_set_updated_at on public.itinerary_collaborators;
create trigger itinerary_collaborators_set_updated_at
before update on public.itinerary_collaborators
for each row execute function public.set_updated_at();

create or replace function public.is_itinerary_owner(p_itinerary_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.itineraries i
    where i.id = p_itinerary_id
      and i.owner_id = (select auth.uid())
  );
$$;

create or replace function public.is_itinerary_editor(p_itinerary_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.itinerary_collaborators c
    where c.itinerary_id = p_itinerary_id
      and c.user_id = (select auth.uid())
      and c.role = 'editor'
  );
$$;

create or replace function public.can_view_itinerary(p_itinerary_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.itineraries i
    where i.id = p_itinerary_id
      and (
        i.is_public = true
        or i.owner_id = (select auth.uid())
        or exists (
          select 1
          from public.itinerary_collaborators c
          where c.itinerary_id = i.id
            and c.user_id = (select auth.uid())
            and c.role = 'editor'
        )
      )
  );
$$;

create or replace function public.can_edit_itinerary(p_itinerary_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_itinerary_owner(p_itinerary_id) or public.is_itinerary_editor(p_itinerary_id);
$$;

create or replace function public.prevent_owner_collaborator()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.itineraries i
    where i.id = new.itinerary_id
      and i.owner_id = new.user_id
  ) then
    raise exception 'The itinerary owner cannot be added as a collaborator.';
  end if;

  return new;
end;
$$;

drop trigger if exists itinerary_collaborators_prevent_owner on public.itinerary_collaborators;
create trigger itinerary_collaborators_prevent_owner
before insert or update on public.itinerary_collaborators
for each row execute function public.prevent_owner_collaborator();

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

drop trigger if exists itineraries_prevent_collaborator_owner_field_update on public.itineraries;
create trigger itineraries_prevent_collaborator_owner_field_update
before update on public.itineraries
for each row execute function public.prevent_collaborator_owner_field_update();

create or replace function public.search_users_for_itinerary_collaboration(
  p_itinerary_id uuid,
  p_query text,
  p_limit integer default 8
)
returns table (
  user_id uuid,
  username text,
  display_name text,
  email text
)
language sql
security definer
stable
set search_path = public, auth
as $$
  select
    p.id as user_id,
    p.username,
    p.display_name,
    u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where public.is_itinerary_owner(p_itinerary_id)
    and length(trim(coalesce(p_query, ''))) >= 2
    and p.id <> (select auth.uid())
    and not exists (
      select 1
      from public.itinerary_collaborators c
      where c.itinerary_id = p_itinerary_id
        and c.user_id = p.id
    )
    and not exists (
      select 1
      from public.itineraries i
      where i.id = p_itinerary_id
        and i.owner_id = p.id
    )
    and (
      p.username ilike trim(p_query) || '%'
      or p.display_name ilike '%' || trim(p_query) || '%'
      or u.email ilike trim(p_query) || '%'
    )
  order by
    case when p.username ilike trim(p_query) || '%' then 0 else 1 end,
    p.username
  limit least(greatest(coalesce(p_limit, 8), 1), 10);
$$;

create or replace function public.get_itinerary_collaborators(p_itinerary_id uuid)
returns table (
  user_id uuid,
  username text,
  display_name text,
  email text,
  role text,
  created_at timestamptz
)
language sql
security definer
stable
set search_path = public, auth
as $$
  select
    p.id as user_id,
    p.username,
    p.display_name,
    u.email,
    c.role,
    c.created_at
  from public.itinerary_collaborators c
  join public.profiles p on p.id = c.user_id
  join auth.users u on u.id = p.id
  where c.itinerary_id = p_itinerary_id
    and public.is_itinerary_owner(p_itinerary_id)
  order by c.created_at asc;
$$;

revoke execute on function public.is_itinerary_owner(uuid) from public;
revoke execute on function public.is_itinerary_editor(uuid) from public;
revoke execute on function public.can_view_itinerary(uuid) from public;
revoke execute on function public.can_edit_itinerary(uuid) from public;
revoke execute on function public.prevent_owner_collaborator() from public;
revoke execute on function public.prevent_collaborator_owner_field_update() from public;
revoke execute on function public.search_users_for_itinerary_collaboration(uuid, text, integer) from public;
revoke execute on function public.get_itinerary_collaborators(uuid) from public;

grant execute on function public.is_itinerary_owner(uuid) to anon, authenticated;
grant execute on function public.is_itinerary_editor(uuid) to anon, authenticated;
grant execute on function public.can_view_itinerary(uuid) to anon, authenticated;
grant execute on function public.can_edit_itinerary(uuid) to anon, authenticated;
grant execute on function public.search_users_for_itinerary_collaboration(uuid, text, integer) to authenticated;
grant execute on function public.get_itinerary_collaborators(uuid) to authenticated;

alter table public.itinerary_collaborators enable row level security;

drop policy if exists "collaborators are readable by itinerary owner or self" on public.itinerary_collaborators;
create policy "collaborators are readable by itinerary owner or self"
on public.itinerary_collaborators for select
to authenticated
using (
  public.is_itinerary_owner(itinerary_id)
  or user_id = (select auth.uid())
);

drop policy if exists "owners can insert itinerary collaborators" on public.itinerary_collaborators;
create policy "owners can insert itinerary collaborators"
on public.itinerary_collaborators for insert
to authenticated
with check (
  public.is_itinerary_owner(itinerary_id)
  and invited_by = (select auth.uid())
  and user_id <> (select auth.uid())
);

drop policy if exists "owners can update itinerary collaborators" on public.itinerary_collaborators;
create policy "owners can update itinerary collaborators"
on public.itinerary_collaborators for update
to authenticated
using (public.is_itinerary_owner(itinerary_id))
with check (
  public.is_itinerary_owner(itinerary_id)
  and user_id <> (select auth.uid())
);

drop policy if exists "owners can delete itinerary collaborators" on public.itinerary_collaborators;
create policy "owners can delete itinerary collaborators"
on public.itinerary_collaborators for delete
to authenticated
using (public.is_itinerary_owner(itinerary_id));

grant select, insert, update, delete on public.itinerary_collaborators to authenticated;

drop policy if exists "itineraries are readable by owner or public" on public.itineraries;
create policy "itineraries are readable by owner public or collaborator"
on public.itineraries for select
to anon, authenticated
using (public.can_view_itinerary(id));

drop policy if exists "itineraries are updatable by owner" on public.itineraries;
create policy "itineraries are updatable by owner or editor"
on public.itineraries for update
to authenticated
using (public.can_edit_itinerary(id))
with check (public.can_edit_itinerary(id));

drop policy if exists "days are readable for owned or public itineraries" on public.itinerary_days;
create policy "days are readable for visible itineraries"
on public.itinerary_days for select
to anon, authenticated
using (public.can_view_itinerary(itinerary_id));

drop policy if exists "days are insertable by itinerary owner" on public.itinerary_days;
create policy "days are insertable by itinerary owner or editor"
on public.itinerary_days for insert
to authenticated
with check (public.can_edit_itinerary(itinerary_id));

drop policy if exists "days are updatable by itinerary owner" on public.itinerary_days;
create policy "days are updatable by itinerary owner or editor"
on public.itinerary_days for update
to authenticated
using (public.can_edit_itinerary(itinerary_id))
with check (public.can_edit_itinerary(itinerary_id));

drop policy if exists "days are deletable by itinerary owner" on public.itinerary_days;
create policy "days are deletable by itinerary owner or editor"
on public.itinerary_days for delete
to authenticated
using (public.can_edit_itinerary(itinerary_id));

drop policy if exists "activities are readable for owned or public itineraries" on public.activities;
create policy "activities are readable for visible itineraries"
on public.activities for select
to anon, authenticated
using (public.can_view_itinerary(itinerary_id));

drop policy if exists "activities are insertable by itinerary owner" on public.activities;
create policy "activities are insertable by itinerary owner or editor"
on public.activities for insert
to authenticated
with check (public.can_edit_itinerary(itinerary_id));

drop policy if exists "activities are updatable by itinerary owner" on public.activities;
create policy "activities are updatable by itinerary owner or editor"
on public.activities for update
to authenticated
using (public.can_edit_itinerary(itinerary_id))
with check (public.can_edit_itinerary(itinerary_id));

drop policy if exists "activities are deletable by itinerary owner" on public.activities;
create policy "activities are deletable by itinerary owner or editor"
on public.activities for delete
to authenticated
using (public.can_edit_itinerary(itinerary_id));

drop policy if exists "Visible activity place images can be read" on public.activity_place_images;
create policy "Visible activity place images can be read"
on public.activity_place_images for select
using (public.can_view_itinerary(itinerary_id));

drop policy if exists "Owners can insert activity place images" on public.activity_place_images;
create policy "Editors can insert activity place images"
on public.activity_place_images for insert
with check (public.can_edit_itinerary(itinerary_id));

drop policy if exists "Owners can update activity place images" on public.activity_place_images;
create policy "Editors can update activity place images"
on public.activity_place_images for update
using (public.can_edit_itinerary(itinerary_id))
with check (public.can_edit_itinerary(itinerary_id));

drop policy if exists "Owners can delete activity place images" on public.activity_place_images;
create policy "Editors can delete activity place images"
on public.activity_place_images for delete
using (public.can_edit_itinerary(itinerary_id));

drop policy if exists "transfer estimates are readable for owned or public itineraries" on public.activity_transfer_estimates;
create policy "transfer estimates are readable for visible itineraries"
on public.activity_transfer_estimates for select
using (public.can_view_itinerary(itinerary_id));

drop policy if exists "transfer estimates are insertable by itinerary owner" on public.activity_transfer_estimates;
create policy "transfer estimates are insertable by itinerary owner or editor"
on public.activity_transfer_estimates for insert
with check (public.can_edit_itinerary(itinerary_id));

drop policy if exists "transfer estimates are updatable by itinerary owner" on public.activity_transfer_estimates;
create policy "transfer estimates are updatable by itinerary owner or editor"
on public.activity_transfer_estimates for update
using (public.can_edit_itinerary(itinerary_id))
with check (public.can_edit_itinerary(itinerary_id));

drop policy if exists "transfer estimates are deletable by itinerary owner" on public.activity_transfer_estimates;
create policy "transfer estimates are deletable by itinerary owner or editor"
on public.activity_transfer_estimates for delete
using (public.can_edit_itinerary(itinerary_id));

drop policy if exists "ai edit runs are readable by owner" on public.ai_edit_runs;
create policy "ai edit runs are readable by initiating editor"
on public.ai_edit_runs for select
to authenticated
using (
  user_id = (select auth.uid())
  and public.can_edit_itinerary(itinerary_id)
);

drop policy if exists "ai edit runs are insertable by owner" on public.ai_edit_runs;
create policy "ai edit runs are insertable by initiating editor"
on public.ai_edit_runs for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and public.can_edit_itinerary(itinerary_id)
);

drop policy if exists "ai edit runs are updatable by owner" on public.ai_edit_runs;
create policy "ai edit runs are updatable by initiating editor"
on public.ai_edit_runs for update
to authenticated
using (
  user_id = (select auth.uid())
  and public.can_edit_itinerary(itinerary_id)
)
with check (
  user_id = (select auth.uid())
  and public.can_edit_itinerary(itinerary_id)
);
