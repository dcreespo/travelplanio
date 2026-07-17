drop trigger if exists itinerary_days_validate_base on public.itinerary_days;
drop trigger if exists itinerary_transfers_validate_links on public.itinerary_transfers;

create or replace function public.validate_itinerary_day_base()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.base_id is not null and not exists (
    select 1
    from public.itinerary_bases b
    where b.id = new.base_id
      and b.itinerary_id = new.itinerary_id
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
  if not exists (
    select 1
    from public.itinerary_days d
    where d.id = new.day_id
      and d.itinerary_id = new.itinerary_id
  ) or not exists (
    select 1
    from public.itinerary_bases b
    where b.id = new.from_base_id
      and b.itinerary_id = new.itinerary_id
  ) or not exists (
    select 1
    from public.itinerary_bases b
    where b.id = new.to_base_id
      and b.itinerary_id = new.itinerary_id
  ) then
    raise exception 'Transfer day and bases must belong to the same itinerary.';
  end if;

  return new;
end;
$$;

create trigger itinerary_days_validate_base
before insert or update of base_id, itinerary_id on public.itinerary_days
for each row execute function public.validate_itinerary_day_base();

create trigger itinerary_transfers_validate_links
before insert or update on public.itinerary_transfers
for each row execute function public.validate_itinerary_transfer_links();

drop function if exists public.validate_itinerary_geography_links();

revoke execute on function public.validate_itinerary_day_base() from public;
revoke execute on function public.validate_itinerary_transfer_links() from public;
