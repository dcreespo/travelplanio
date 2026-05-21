create table if not exists public.ai_edit_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  itinerary_id uuid not null references public.itineraries(id) on delete cascade,
  scope text not null,
  scope_id uuid,
  action text not null,
  status text not null,
  model text not null,
  prompt_version text not null,
  context_hash text,
  input_summary jsonb,
  preview_payload jsonb,
  validation_error text,
  expires_at timestamptz not null,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_edit_runs_scope_check check (scope in ('trip', 'title', 'day', 'activity')),
  constraint ai_edit_runs_status_check check (status in ('preview_started', 'preview_ready', 'preview_failed', 'applied', 'cancelled', 'expired'))
);

create index if not exists ai_edit_runs_user_created_idx
on public.ai_edit_runs(user_id, created_at desc);

create index if not exists ai_edit_runs_itinerary_scope_idx
on public.ai_edit_runs(itinerary_id, scope, scope_id);

drop trigger if exists ai_edit_runs_set_updated_at on public.ai_edit_runs;
create trigger ai_edit_runs_set_updated_at
before update on public.ai_edit_runs
for each row execute function public.set_updated_at();

alter table public.ai_edit_runs enable row level security;

drop policy if exists "ai edit runs are readable by owner" on public.ai_edit_runs;
create policy "ai edit runs are readable by owner"
on public.ai_edit_runs for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "ai edit runs are insertable by owner" on public.ai_edit_runs;
create policy "ai edit runs are insertable by owner"
on public.ai_edit_runs for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "ai edit runs are updatable by owner" on public.ai_edit_runs;
create policy "ai edit runs are updatable by owner"
on public.ai_edit_runs for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

grant select, insert, update on public.ai_edit_runs to authenticated;
