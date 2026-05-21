create table if not exists public.user_billing (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  plan text not null default 'free',
  subscription_status text,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_billing_plan_check check (plan in ('free', 'pro')),
  constraint user_billing_subscription_status_check check (
    subscription_status is null
    or subscription_status in (
      'incomplete',
      'incomplete_expired',
      'trialing',
      'active',
      'past_due',
      'canceled',
      'unpaid',
      'paused'
    )
  )
);

create table if not exists public.trip_passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  status text not null default 'active',
  purchased_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trip_passes_status_check check (status in ('active', 'refunded', 'revoked')),
  constraint trip_passes_unique_user_itinerary unique (user_id, itinerary_id)
);

create table if not exists public.usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  itinerary_id uuid references public.itineraries(id) on delete set null,
  event_type text not null,
  quantity integer not null default 1,
  metadata jsonb,
  created_at timestamptz not null default now(),
  constraint usage_events_event_type_check check (event_type in ('ai_trip_generation', 'smart_ai_edit', 'full_trip_recreation')),
  constraint usage_events_quantity_positive check (quantity > 0)
);

create index if not exists user_billing_customer_idx
on public.user_billing(stripe_customer_id);

create index if not exists user_billing_subscription_idx
on public.user_billing(stripe_subscription_id);

create index if not exists trip_passes_user_status_idx
on public.trip_passes(user_id, status);

create index if not exists trip_passes_itinerary_idx
on public.trip_passes(itinerary_id);

create index if not exists usage_events_user_event_created_idx
on public.usage_events(user_id, event_type, created_at desc);

create index if not exists usage_events_trip_event_created_idx
on public.usage_events(user_id, itinerary_id, event_type, created_at desc);

drop trigger if exists user_billing_set_updated_at on public.user_billing;
create trigger user_billing_set_updated_at
before update on public.user_billing
for each row execute function public.set_updated_at();

drop trigger if exists trip_passes_set_updated_at on public.trip_passes;
create trigger trip_passes_set_updated_at
before update on public.trip_passes
for each row execute function public.set_updated_at();

alter table public.user_billing enable row level security;
alter table public.trip_passes enable row level security;
alter table public.usage_events enable row level security;

drop policy if exists "users can read their own billing state" on public.user_billing;
create policy "users can read their own billing state"
on public.user_billing for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "users can read their own trip passes" on public.trip_passes;
create policy "users can read their own trip passes"
on public.trip_passes for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "users can read their own usage events" on public.usage_events;
create policy "users can read their own usage events"
on public.usage_events for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "users can insert their own usage events" on public.usage_events;
create policy "users can insert their own usage events"
on public.usage_events for insert
to authenticated
with check (user_id = (select auth.uid()));

grant select on public.user_billing to authenticated;
grant select on public.trip_passes to authenticated;
grant select, insert on public.usage_events to authenticated;
