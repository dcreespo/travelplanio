# Accounts, Data, and Sharing

Travelplanio stores user profiles and itineraries in Supabase Postgres, with Supabase Auth for identity and RLS for access control.

## User Capabilities

- Users can sign up with email and password.
- Users can log in and log out.
- Users can request a password reset email from the login flow.
- Users can set a new password from a valid Supabase password recovery link.
- Signed-out visitors can fill out the public itinerary creation form before authenticating.
- Signed-out visitors must sign up or sign in before itinerary generation writes data.
- Pending public creation form data is carried through the auth modal so generation can resume after successful authentication.
- Users can set a username and display name during onboarding or profile creation.
- Users can open an authenticated account settings page to view and update username and display name in the Profile section.
- Users can view their own saved itineraries.
- Users can view itineraries privately shared with them as editor collaborators.
- Owners can search existing Travelplanio users by supported account identifiers and invite them as editor collaborators.
- Owners cannot invite themselves or create duplicate collaborator records.
- Owners can remove collaborators from their own itineraries.
- Editor collaborators can open shared trips from their own dashboard and edit itinerary content where editing features exist.
- Editor collaborators cannot delete the entire trip, manage collaborators, remove the owner, or manage billing/entitlements.
- Users can favorite and unfavorite their own saved itineraries with immediate optimistic feedback while the server action persists the change.
- Users can delete their own saved itineraries from the dashboard with immediate optimistic removal while the server action persists the deletion.
- Users can favorite and unfavorite their own itinerary from the trip-detail view with immediate optimistic feedback.
- Users can delete their own itinerary from the trip-detail view after confirmation and are redirected to the dashboard.
- Users can edit itineraries they own and can edit itinerary content on itineraries where they are editor collaborators.
- Users can edit their own trip title and day information from the owner itinerary workspace.
- Users can run AI editing actions only on itineraries they own.
- Users must select a valid Google Places result when adding an activity, and server actions validate that selection before persistence.
- Activity detail fields are provider-backed in the first version and are not manually editable after creation.
- Users can add, delete, and reorder owned itinerary days and activities within enforced limits.
- Users can add Google Places POIs from the owner itinerary map to owned itinerary days, with the same ownership and max 12 activities/day enforcement as manual activity creation.
- Users can unlock Pro account-wide billing through Stripe-hosted Checkout.
- Users can unlock Trip Pass for one owned itinerary through Stripe-hosted Checkout.
- Users can start existing-itinerary Trip Pass checkout from the dashboard trip-card overflow menu or from premium limit prompts.
- Users can open Stripe-hosted Customer Portal from Account settings to manage payment methods, invoices, cancellation, and subscriptions.
- Public read-only user itinerary sharing is not part of the MVP; itinerary access is limited to owners and authenticated editor collaborators.
- Signed-in users can open an avatar account menu with identity, Dashboard, Account settings, Subscription, and Sign out.
- Pro users see a compact Pro badge on their avatar/account menu.
- Global settings gear controls are not shown in public or authenticated navigation; account settings are accessed through the avatar menu.
- Account settings includes Profile, Security, Subscription, and Usage sections for the MVP.
- The Security section sends a password reset email for the signed-in account.
- The Usage section shows account plan limits, current monthly AI usage, structural trip limits, and itinerary-specific Trip Pass usage.
- Notification and Help Center settings are not part of the MVP account settings surface.

## Database Schema

- `profiles`: user profile rows keyed by Supabase Auth user ID.
- `itineraries`: top-level itinerary records with owner, selected geographic scope, planning mode, dates, locale, title, favorite state, and generation metadata.
- `itinerary_bases`: ordered Google-backed city bases inside an itinerary's selected scope.
- `itinerary_collaborators`: private editor access rows linking existing users to itineraries they do not own.
- `itinerary_days`: day records belonging to itineraries with date, day number, assigned city base, summary, and ordering metadata.
- `itinerary_transfers`: approximate inter-base transitions attached to the day on which the destination base changes.
- `activities`: itinerary entries belonging to days with type, title, description, timing, place data, coordinates, provider metadata, and sort order.
- `activity_place_images`: normalized activity image metadata with provider references, dimensions, attribution, fetch timing, and itinerary/activity ownership links.
- `ai_generations`: optional audit records for generation status, model, prompt version, validation errors, and itinerary linkage.
- `user_billing`: local billing state keyed by user, including Stripe customer/subscription IDs, plan, subscription status, and current period end.
- `trip_passes`: one-time paid itinerary unlocks attached directly to one owned itinerary.
- `usage_events`: usage ledger for AI trip generation and AI edits.

## Recommended Tables

```sql
profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)

itineraries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  destination text not null,
  start_date date,
  end_date date,
  locale text not null default 'en',
  is_favorite boolean not null default false,
  ai_model text,
  prompt_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)

itinerary_days (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references itineraries(id) on delete cascade,
  day_number integer not null,
  date date,
  title text,
  summary text,
  sort_order integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (itinerary_id, day_number)
)

activities (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references itineraries(id) on delete cascade,
  day_id uuid not null references itinerary_days(id) on delete cascade,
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
  updated_at timestamptz not null default now()
)

ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  itinerary_id uuid references itineraries(id) on delete set null,
  status text not null,
  model text not null,
  prompt_version text not null,
  destination text not null,
  start_date date,
  end_date date,
  validation_error text,
  created_at timestamptz not null default now()
)

itinerary_collaborators (
  id uuid primary key default gen_random_uuid(),
  itinerary_id uuid not null references itineraries(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null default 'editor',
  invited_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (itinerary_id, user_id)
)
```

## RLS Policy Plan

- Enable RLS on all public tables.
- `profiles`: users can read and update their own profile; usernames and display names can be exposed only where required for private collaboration UI.
- `itineraries`: owners can select, insert, update, and delete their own itineraries.
- `itineraries`: editor collaborators can select private shared itineraries and update only content fields allowed by server actions; owner-only fields remain protected.
- `itinerary_days`: owners can manage days through the parent itinerary.
- `itinerary_days`: editor collaborators can manage days through the parent itinerary where editor access permits.
- `itinerary_bases`: visible with the parent itinerary, but selected scope and base-sequence mutations remain owner-only.
- `itinerary_transfers`: visible with the parent itinerary and editable through permitted itinerary content actions.
- `activities`: owners can manage activities through the parent itinerary.
- `activities`: editor collaborators can manage activities through the parent itinerary where editor access permits.
- `activity_place_images`: owners can read and manage image metadata through the parent itinerary.
- `activity_place_images`: editor collaborators can read and manage image metadata through the parent itinerary when their edits create or update activity media.
- `itinerary_collaborators`: owners can manage collaborators for their own itineraries; collaborators can read only their own collaborator rows and cannot manage other collaborators.
- `ai_generations`: users can insert and read only their own generation records.
- No policy grants public insert, update, or delete permissions.
- Server-side code never depends on client-supplied owner IDs for authorization.

## Constraints

- Public read-only user itinerary sharing is out of scope for MVP.
- Owner views can be editable.
- Collaborator views can be editable for itinerary content, but owner-only controls are hidden and enforced server-side.
- Owner itinerary pages expose contextual owner controls in the normal workspace.
- Owner AI controls are hidden from demo pages and authenticated non-owners without owner access.
- Owner edit server actions enforce plan-specific max days, min 1 day, and max 12 activities per day.
- Owner activity add server actions validate selected Google Places IDs server-side and persist provider-backed place data instead of trusting free-text place fields.
- Owner POI add-to-trip actions re-fetch Google Place details server-side and do not trust client-provided POI metadata for persistence.
- Sensitive API keys remain server-only.
- Database writes validate ownership and structured data before persistence.
- Collaboration access does not grant collaborator premium entitlement; premium and AI actions use owner or trip entitlement checks when billing exists.
- Collaboration access requires the owner to have Pro or an active Trip Pass for the itinerary.
- Paid access is granted only from verified Stripe webhook state.
- AI edit previews and apply actions validate ownership and structured output before persistence, and destructive AI edits require explicit apply.
- Placeholder account and trip controls copied from the v0 UI must not create persistent records or modify user data until their server behavior is implemented.
- Favorite and delete controls on dashboard and owner trip-detail views are backed by server actions and use optimistic UI updates so the interface does not wait on the network before reflecting the requested change.
- Subscription and Security controls inside Account settings are backed by real billing and password reset flows.
- Usage controls inside Account settings read existing itinerary, Trip Pass, and usage ledger data server-side; they do not create a separate quota store.
- Usage displays owned trips, monthly AI trip generations, monthly AI edits, longest owned trip day count, busiest day activity count, and active Trip Pass usage scoped to each unlocked itinerary.
- Notification and Help Center controls are intentionally omitted from MVP account settings.
- Account settings explains that Trip Pass is itinerary-specific, lists only active itinerary-attached Trip Passes when present, and keeps Trip Pass separate from the account-wide Pro plan.

## Related Specs

- [Travelplanio Product Scope](./travelplanio-product-scope.md) - user-facing account and collaboration requirements.
- [Itinerary Planning](./itinerary-planning.md) - saved itinerary and activity behavior.
- [Application Architecture](./application-architecture.md) - Supabase integration and route structure.

## Source

- Planned: `lib/supabase/`
- Planned: `supabase/migrations/`
- Planned: `app/login/`
- Planned: `app/forgot-password/`
- Planned: `app/reset-password/`
- Planned: `app/signup/`
- Planned: `app/app/settings/`
