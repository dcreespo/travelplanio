# Stripe Billing and Entitlements Implementation Plan

## Summary

Implement Stripe-hosted Checkout, Stripe Customer Portal billing management, persistent billing state, plan limit enforcement, usage tracking, Trip Pass itinerary unlocks, Pro account entitlements, and the local account settings Subscription/Billing overview.

This work should keep Stripe payment collection fully hosted by Stripe. The app should never collect cards, embed checkout, or grant paid access from success URLs. Webhooks and server-side entitlement checks are the source of truth.

The official `stripe` package is not currently installed. It is the only production dependency this plan expects to add, using `pnpm add stripe`, because the request explicitly allows it if required.

## Current Codebase Findings

- `components/landing/pricing.tsx` contains the current pricing cards. Free currently says `Up to 2 basic trips`; Trip Pass currently says `Up to 14 days`; Pro already shows `$39.99/year` and `or $4.99/month`.
- `DESIGN.md` still describes Trip Pass as `$6.99` and paid CTAs as non-mutating placeholders.
- `app/app/settings/page.tsx` has a real Profile section but renders Subscription, Security, Notifications, and Help as one generic non-mutating `ComingSoonSection`.
- No Stripe code, checkout routes, portal routes, billing tables, `usage_events`, `trip_passes`, or `user_billing` tables exist.
- `package.json` has no Stripe dependency and uses `pnpm@10.11.0`.
- `.env.example` and `.env` currently include Supabase, AI Gateway, Google Places, Google Maps, and `NEXT_PUBLIC_APP_URL`; they do not include Stripe env vars.
- Supabase migrations currently define `profiles`, `itineraries`, `itinerary_days`, `activities`, `ai_generations`, `activity_place_images`, `activity_transfer_estimates`, `ai_edit_runs`, and `itinerary_collaborators`.
- Server Supabase access currently uses the anon-key cookie client in `lib/supabase/server.ts`. Stripe webhooks will need a server-only Supabase service-role client for unauthenticated system writes.
- Initial itinerary generation lives in `lib/itinerary/actions.ts`. It validates a selected Google destination, calculates day count, calls AI Gateway, persists itinerary/day/activity rows, inserts `ai_generations`, upserts Google Places photo metadata, recomputes transfers, then redirects.
- AI edit actions live in `lib/itinerary/ai-edit-actions.ts`. They already have a future billing hook via `assertCanUseCollaborativeAiAction` in `lib/itinerary/access.ts`, but that hook currently returns true.
- Collaboration actions live in `lib/itinerary/collaboration-actions.ts`; owner invite/remove actions currently check ownership but not billing entitlement.
- Dashboard loading in `app/app/page.tsx` loads owned trips plus private collaborator trips, then passes `TripCardView[]` into `V0AppShell`.
- Owner/collaborator/public trip pages all render `V0ItineraryShell`; access capabilities come from `lib/itinerary/access.ts`.
- Existing hard limits are scattered:
  - `lib/itinerary/dates.ts` caps generated day count at 7.
  - `components/app/v0-app-shell.tsx` and `components/app/guest-create-shell.tsx` cap date selection at 7 days.
  - `lib/itinerary/mutations.ts` caps add-day at 7 and add-activity/POI at 8.
  - `components/itinerary/v0-itinerary-shell.tsx` caps add-day UI at 7 and add-activity/POI UI at 8.
  - `lib/itinerary/ai-edit-schemas.ts` caps AI edit days at 7 and activities at 8.
- No dedicated test files were found with the narrowed `rg --files` test/spec search.
- `git status --short` could not run because Git reports dubious ownership for this checkout. This does not block planning, but the implementation pass should resolve or work around it before reporting changed files.

## Target Pricing and Entitlement Model

- Free:
  - $0, Free forever.
  - Up to 5 basic trips.
  - Up to 3 days/trip.
  - 1 AI trip generation/month.
  - 3 smart AI edits/month.
  - Read-only sharing.
  - No collaborative editing.
  - No full trip recreation.
- Trip Pass:
  - $4.99 one-time per trip.
  - Unlocks exactly one owned itinerary.
  - Up to 21 days on the unlocked itinerary.
  - 1 AI trip generation for that trip.
  - 30 smart AI edits for that trip.
  - Read-only sharing.
  - Collaborative editing on the unlocked trip.
  - 1 full trip recreation for that trip.
- Pro:
  - $39.99/year or $4.99/month.
  - Account-wide premium access.
  - Up to 20 premium trips.
  - Up to 21 days/trip.
  - 10 AI trip generations/month.
  - 100 smart AI edits/month.
  - Read-only sharing.
  - Collaborative editing.
  - 5 full trip recreations/month.
- Global:
  - All tiers support up to 12 activities/stops per day.
  - The 12 stops/day limit is server-enforced and reflected in limit messages, but not shown in landing pricing feature lists.

## Recommended Architecture

- Add billing modules under `lib/billing/`:
  - `plans.ts` for immutable plan constants, event types, active subscription statuses, and `MAX_ACTIVITIES_PER_DAY = 12`.
  - `stripe.ts` for server-only Stripe client creation and env validation.
  - `customers.ts` for lazy Stripe Customer creation and customer lookup/update.
  - `entitlements.ts` for central user/trip entitlement and limit helpers.
  - `usage.ts` for usage classification, monthly windows, count queries, and usage recording.
  - `actions.ts` for server actions that create Checkout Sessions and Customer Portal sessions.
- Add a server-only Supabase service-role helper, for example `lib/supabase/service.ts`, used only by Stripe webhook processing and other trusted server-only system writes.
- Add Stripe route handlers:
  - `app/api/stripe/webhook/route.ts` for raw-body signature-verified webhooks.
  - Optional redirect route handlers only if server actions are not enough for landing/header flows.
- Keep Checkout and Portal flows server-side:
  - Server actions create Stripe Checkout Sessions and redirect to `session.url`.
  - Server actions create Stripe Customer Portal sessions and redirect to `session.url`.
  - Browser code never receives server-only Stripe keys and never creates payment sessions directly.
- Keep billing UI as local overview only:
  - Landing pricing cards market the tiers and route into existing create/auth/settings flows.
  - Account settings shows current local billing state, limits, upgrade buttons, and a Manage billing button.
  - Stripe Customer Portal manages payment methods, invoices, cancellations, and subscription changes.

## Phase 1: Specs, Design, Dependency, and Environment Contract

- [ ] Update `specs/travelplanio-product-scope.md` with paid billing now in scope, final prices, final limits, hosted Checkout, hosted Customer Portal, Trip Pass itinerary scope, Pro account scope, and 12 stops/day.
- [ ] Update `specs/itinerary-planning.md` with plan-specific day limits, global 12 stops/day, AI usage gating, full-trip recreation gating, and premium collaboration gating.
- [ ] Update `specs/accounts-data-sharing.md` with billing tables, Stripe Customer IDs, Trip Pass rows, usage events, webhook-backed entitlements, and settings billing UI.
- [ ] Update `specs/application-architecture.md` with Stripe modules, webhook route, service-role server client, entitlement helpers, environment variables, and security constraints.
- [ ] Update `specs/index.md` with Stripe, billing, checkout, portal, subscription, Trip Pass, Pro, usage limit, entitlement, and webhook keywords.
- [ ] Update `DESIGN.md` so pricing no longer says `$6.99` or non-mutating paid CTAs, and so settings subscription is a real billing overview.
- [ ] Add the official Stripe dependency with `pnpm add stripe` if still missing.
- [ ] Add required Stripe env vars to `.env.example`: `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` if any browser-loaded Stripe link/helper genuinely needs it, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_TRIP_PASS`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`, and `NEXT_PUBLIC_APP_URL`.
- [ ] Keep all secret env reads server-only and avoid importing Stripe server modules into client components.

## Phase 2: Database Schema, RLS, and Billing State

- [ ] Add a migration for `user_billing`:
  - `user_id uuid primary key references auth.users(id) on delete cascade`.
  - `stripe_customer_id text unique`.
  - `stripe_subscription_id text`.
  - `plan text not null default 'free'`.
  - `subscription_status text`.
  - `current_period_end timestamptz`.
  - standard `created_at` and `updated_at`.
  - checks for known plan values and safe subscription status values.
  - indexes on `stripe_customer_id` and `stripe_subscription_id`.
- [ ] Add a migration for `trip_passes`:
  - `id uuid primary key default gen_random_uuid()`.
  - `user_id uuid not null references auth.users(id) on delete cascade`.
  - `itinerary_id uuid not null references public.itineraries(id) on delete cascade`.
  - `stripe_checkout_session_id text unique`.
  - `stripe_payment_intent_id text`.
  - `status text not null default 'active'`.
  - `purchased_at timestamptz`.
  - standard timestamps.
  - `unique(user_id, itinerary_id)`.
  - index by `itinerary_id`.
- [ ] Add `usage_events` unless an equivalent table exists at implementation time:
  - `id uuid primary key default gen_random_uuid()`.
  - `user_id uuid not null references auth.users(id) on delete cascade`.
  - `itinerary_id uuid null references public.itineraries(id) on delete set null`.
  - `event_type text not null`.
  - `quantity integer not null default 1`.
  - `metadata jsonb`.
  - `created_at timestamptz not null default now()`.
  - event type check for `ai_trip_generation`, `smart_ai_edit`, and `full_trip_recreation`.
  - indexes for monthly counting by `(user_id, event_type, created_at desc)` and trip-scoped counting by `(user_id, itinerary_id, event_type, created_at desc)`.
- [ ] Add updated-at triggers using the existing `public.set_updated_at()` function.
- [ ] Add RLS:
  - Users can select their own billing state, trip passes, and usage events.
  - Users can insert their own usage events only through authenticated server actions where acceptable.
  - Webhooks use the service-role server client for customer/subscription/trip-pass updates.
  - No public/anon mutation policies on billing tables.
- [ ] Add grants consistent with current migrations.
- [ ] Make webhook upserts idempotent with unique constraints on checkout session, payment intent where present, and subscription/customer identifiers.

## Phase 3: Billing and Entitlement Helpers

- [ ] Implement immutable plan constants in `lib/billing/plans.ts`:
  - Free, Trip Pass, and Pro limits exactly as requested.
  - Shared `MAX_ACTIVITIES_PER_DAY = 12`.
  - Active Pro statuses: `active` and `trialing`.
  - Non-granting statuses: `canceled`, `incomplete_expired`, `unpaid`, invalid/unknown.
  - Treat `past_due` conservatively by not granting new premium actions unless product later chooses a grace policy.
- [ ] Implement `getUserBillingState(userId)` with default Free behavior when no `user_billing` row exists.
- [ ] Implement `getOrCreateStripeCustomer(userId)`:
  - Query local `user_billing.stripe_customer_id`.
  - Reuse existing customer when present.
  - Lazily create a Stripe Customer only for Pro checkout, Trip Pass checkout, or explicit billing portal action.
  - Store the customer ID after creation.
- [ ] Implement `hasActivePro(userId)` from local `user_billing`, not from client claims.
- [ ] Implement `hasTripPass(userId, itineraryId)` from `trip_passes` with `status = active`.
- [ ] Implement `getTripEntitlement(userId, itineraryId?)`:
  - Pro wins account-wide.
  - Active Trip Pass applies only to that owned itinerary.
  - Free is default.
- [ ] Implement `getPlanLimits(userId, itineraryId?)`.
- [ ] Implement `canCreateTrip(userId)`:
  - Free: owned trip count below 5.
  - Pro: owned trip count below 20.
  - Trip Pass alone does not raise account-wide trip creation count.
- [ ] Implement `canAddDay(userId, itineraryId)`:
  - Free: maximum 3 days.
  - Trip Pass/Pro: maximum 21 days.
  - Preserve minimum 1 day.
- [ ] Implement `canAddActivityToDay(userId, dayId)` with the global 12 activity/day limit.
- [ ] Implement `canGenerateAiTrip`, `canUseSmartAiEdit`, `canUseFullTripRecreation`, and `canUseCollaboration`.
- [ ] Centralize usage classification:
  - initial itinerary generation -> `ai_trip_generation`.
  - title generation, day regeneration, day pace edits, activity replacement, nearby alternative, shorter/immersive detail edits -> `smart_ai_edit`, except full trip regeneration.
  - full trip regeneration -> `full_trip_recreation`.
- [ ] Decide and document usage recording timing:
  - Recommended: record initial `ai_trip_generation` only after itinerary persistence succeeds.
  - Recommended: record AI edit usage after a preview is successfully generated and validated, not again on apply, because the expensive AI result is then usable.
  - If AI succeeds but later persistence/apply fails, keep the event when an applicable preview was produced and document this in the implementation notes.

## Phase 4: Stripe Checkout, Portal, and Webhooks

- [ ] Add Pro checkout server action:
  - Validate authenticated user.
  - Validate interval as `monthly` or `yearly`.
  - Lazily get/create Stripe Customer.
  - Use `mode: "subscription"`.
  - Use `STRIPE_PRICE_PRO_MONTHLY` or `STRIPE_PRICE_PRO_YEARLY`.
  - Add metadata: `type=pro`, `user_id`.
  - Success URL returns to `/app/settings?section=subscription&checkout=success`.
  - Cancel URL returns to `/app/settings?section=subscription&checkout=cancelled`.
  - Redirect only to Stripe-hosted `session.url`.
- [ ] Add Trip Pass checkout server action:
  - Validate authenticated user.
  - Validate owned itinerary ID.
  - If active Pro exists, return a no-purchase-needed response or redirect back with a clear message.
  - If active Trip Pass already exists for the itinerary, do not create duplicate checkout.
  - Lazily get/create Stripe Customer.
  - Use `mode: "payment"`.
  - Use `STRIPE_PRICE_TRIP_PASS`.
  - Add metadata: `type=trip_pass`, `user_id`, `itinerary_id`.
  - Success URL returns to `/app/itineraries/[id]?checkout=success`.
  - Cancel URL returns to `/app/itineraries/[id]?checkout=cancelled`.
  - Redirect only to Stripe-hosted `session.url`.
- [ ] Add Billing Portal server action:
  - Validate authenticated user.
  - Use existing Stripe Customer when present.
  - Only create a Stripe Customer on portal action if product intentionally wants a blank portal for a Free user; recommended first version is to show Manage billing only when a customer exists.
  - Create a Stripe Customer Portal session with return URL `/app/settings?section=subscription`.
  - Redirect only to Stripe-hosted portal URL.
- [ ] Add `app/api/stripe/webhook/route.ts`:
  - Read raw body with `request.text()` or equivalent.
  - Verify `stripe-signature` with `STRIPE_WEBHOOK_SECRET`.
  - Return 400 for invalid signatures.
  - Process events idempotently.
- [ ] Handle `checkout.session.completed`:
  - For `type=trip_pass`, require paid payment status, metadata user/itinerary IDs, verify itinerary ownership with service-role Supabase, then upsert active `trip_passes`.
  - For `type=pro`, ensure customer/billing mapping exists when possible, but rely on subscription events for long-term status.
- [ ] Handle `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted`:
  - Resolve user via local customer mapping and/or metadata.
  - Store customer ID, subscription ID, subscription status, current period end, and `plan`.
  - Set `plan = pro` only for `active` or `trialing`.
  - Downgrade to Free for canceled, incomplete expired, unpaid, invalid, and conservative past due handling.
- [ ] Handle `invoice.payment_succeeded` and `invoice.payment_failed` if needed to refresh status and surface payment issue state.
- [ ] Never grant access from success pages alone.

## Phase 5: Enforce Limits in Existing Product Flows

- [ ] Replace scattered hard-coded day/activity constants with shared billing limit helpers.
- [ ] Update `lib/itinerary/dates.ts` to avoid a fixed 7-day cap and support caller-provided maximum days.
- [ ] Update `/new`, `/app/new`, `GuestCreateShell`, and `V0AppShell` date range UI:
  - Free default shows and enforces 3 days.
  - Pro shows and enforces 21 days.
  - Trip Pass intent can show 21 days only when the flow can create or unlock an itinerary before premium generation.
- [ ] Add server-side checks before initial AI generation:
  - `canCreateTrip`.
  - plan-specific day limit.
  - `canGenerateAiTrip`.
  - selected Google destination remains required.
- [ ] Record `ai_trip_generation` only after successful generation and persistence.
- [ ] Add clear errors for Free users at 5 trips, Free users requesting more than 3 days, and users over monthly AI generation limits.
- [ ] Update add-day server action to use `canAddDay`, allowing 3 days for Free and 21 for Trip Pass/Pro.
- [ ] Update add-activity and add-POI server actions to enforce 12 activities/day.
- [ ] Update AI edit schemas from 8 to 12 activities/day where appropriate, and from 7 to entitlement-aware 3/21 day constraints for trip-level replacement.
- [ ] Add entitlement checks before AI edit preview generation:
  - smart edits use `canUseSmartAiEdit`.
  - full trip regeneration uses `canUseFullTripRecreation`.
  - title suggestions count as smart edits unless a later helper intentionally classifies them separately.
- [ ] Add usage event recording after successful AI edit preview creation.
- [ ] Update apply flows to re-check entitlement where required, especially for full-trip apply, without double-counting usage.
- [ ] Gate collaboration:
  - `addItineraryCollaborator` and related owner invite actions require `canUseCollaboration(ownerId, itineraryId)`.
  - Editor collaborator content actions should only allow editor edits when the itinerary owner's Pro/Trip Pass entitlement permits collaboration.
  - Existing collaborator rows may remain in the database, but Free/downgraded owners should not get active collaborative editing until entitlement returns.
- [ ] Preserve read-only public sharing regardless of billing state.

## Phase 6: UI Integration

- [ ] Update `components/landing/pricing.tsx` feature copy exactly:
  - Free: Up to 5 basic trips, Up to 3 days/trip, Generate 1 AI trip/month, 3 smart AI edits/month, Read-only sharing, No collaborative editing, No full trip recreation.
  - Trip Pass: Unlock 1 premium trip, Up to 21 days, Generate 1 AI trip, 30 smart AI edits, Read-only sharing, Collaborative editing, 1 full trip recreation.
  - Pro: Up to 20 premium trips, Up to 21 days/trip, Generate 10 AI trips/month, 100 smart AI edits/month, Read-only sharing, Collaborative editing, 5 full trip recreations/month.
- [ ] Keep Trip Pass visually emphasized and Pro less dominant.
- [ ] Do not add `12 stops/day` to pricing cards.
- [ ] Set Free CTA to `/new` or the existing create-trip entry.
- [ ] Set Trip Pass CTA to `/new?intent=trip-pass` or the safest create-trip flow, then surface `Unlock this trip` once an owned itinerary exists.
- [ ] Set Pro CTA for signed-in users to Pro checkout or settings billing; for signed-out users, use the existing auth flow or a new safe `next`/post-auth intent path.
- [ ] Extend auth continuation if needed:
  - Current auth continuation only resumes pending itinerary generation.
  - Add safe post-auth intent support for Pro checkout/settings return and Trip Pass intent without granting access client-side.
- [ ] Replace the Subscription placeholder in `app/app/settings/page.tsx` with a billing overview:
  - Current plan: Free or Pro.
  - Subscription status if present.
  - Renewal/cancel date from `current_period_end` when available.
  - Plan limits summary.
  - Go Pro yearly and Go Pro monthly buttons.
  - Manage billing button only when appropriate.
  - Optional Trip Pass list with copy that clearly says Trip Passes unlock specific trips.
- [ ] Add billing UI components under `components/billing/` or keep small server-rendered sections inside settings if simpler.
- [ ] Add itinerary page billing state:
  - Pro owners do not see Trip Pass purchase prompts.
  - Trip Pass owners see that the trip is unlocked.
  - Free owners see `Unlock this trip` near premium actions and limit messages.
  - Collaborators do not manage billing/entitlements.
- [ ] Add dashboard limit messaging:
  - Free user at 5 trips sees upgrade prompt instead of silent failure.
  - Pro user at 20 trips sees a limit message.
- [ ] Keep owner, shared public read-only, collaborator, and demo itinerary views consistent where the request changes shared components.

## Phase 7: Trip Pass Creation Flow Detail

- [ ] Preserve current standard Free generation flow for normal `/new` and `/app/new`, subject to Free/Pro limits.
- [ ] Implement a safe Trip Pass intent flow for `/new?intent=trip-pass`:
  - Recommended approach: create an owned draft itinerary row before checkout so Trip Pass checkout can receive an itinerary ID.
  - The draft should not grant premium features until the webhook activates the Trip Pass.
  - After webhook activation, allow the user to generate the premium itinerary for that unlocked trip within the Trip Pass limits.
  - Avoid granting from the success URL; success only returns to the itinerary page and reloads local webhook-updated state.
- [ ] If draft itineraries are too broad for the first pass, use the safer existing flow:
  - Route Trip Pass CTA to the normal create flow.
  - Enforce Free generation limits.
  - Show `Unlock this trip` only after a real owned itinerary exists.
  - Document that new 21-day Trip Pass generation needs the draft-itinerary flow before launch.
- [ ] Do not create duplicate Trip Pass checkout sessions for already-unlocked itineraries.

## Phase 8: Security and Hardening

- [ ] Keep `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, Supabase service role key, AI credentials, and privileged Google Places keys server-only.
- [ ] Do not trust client-submitted plan, price, interval beyond enum validation, entitlement, owner ID, usage count, or itinerary ownership.
- [ ] Verify itinerary ownership before creating Trip Pass checkout.
- [ ] Verify itinerary ownership again in the webhook before granting Trip Pass.
- [ ] Make all premium actions server-enforced, not just disabled in UI.
- [ ] Keep Checkout Session price IDs server-selected from env vars.
- [ ] Ensure Customer Portal is the only management path for payment methods, invoices, subscription cancellation, and subscription management.
- [ ] Ensure public/read-only pages never expose mutating billing, collaboration, or AI actions.
- [ ] Review RLS and service-role usage before shipping.

## Expected Files and Areas To Touch

- `package.json` and `pnpm-lock.yaml` for the official Stripe package.
- `.env.example` for Stripe env vars.
- `specs/index.md`, `specs/travelplanio-product-scope.md`, `specs/itinerary-planning.md`, `specs/accounts-data-sharing.md`, `specs/application-architecture.md`.
- `DESIGN.md`.
- New billing modules under `lib/billing/`.
- New server-only Supabase helper under `lib/supabase/`.
- New Stripe webhook route under `app/api/stripe/webhook/route.ts`.
- New billing UI components under `components/billing/` if warranted.
- `components/landing/pricing.tsx`.
- `app/app/settings/page.tsx`.
- `components/navigation/account-controls.tsx` only if Subscription link behavior changes.
- `components/app/guest-create-shell.tsx`, `components/app/v0-app-shell.tsx`, `app/new/page.tsx`, `app/app/new/page.tsx`, and auth forms/actions if post-auth checkout continuation is implemented.
- `lib/auth/actions.ts` and `components/auth/auth-form.tsx` if adding post-auth billing intents.
- `lib/itinerary/actions.ts`, `lib/itinerary/dates.ts`, `lib/itinerary/mutations.ts`, `lib/itinerary/ai-edit-schemas.ts`, `lib/itinerary/ai-edit-actions.ts`, `lib/itinerary/access.ts`, and `lib/itinerary/collaboration-actions.ts`.
- `components/itinerary/v0-itinerary-shell.tsx`.
- `app/app/page.tsx` for dashboard limits and prompts.
- New Supabase migration(s) under `supabase/migrations/`.

## Verification Checklist

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Run relevant tests if any are added.
- [ ] Landing pricing reflects the final feature set exactly.
- [ ] Free shows up to 5 basic trips.
- [ ] Trip Pass shows up to 21 days.
- [ ] Pro shows up to 20 premium trips.
- [ ] Pro shows `$39.99/year` and `or $4.99/month`.
- [ ] Pricing cards do not mention 12 stops/day.
- [ ] Trip Pass remains visually emphasized.
- [ ] Signed-in user can start Pro yearly checkout.
- [ ] Signed-in user can start Pro monthly checkout.
- [ ] Signed-in user can start Trip Pass checkout for an owned itinerary.
- [ ] User cannot start Trip Pass checkout for another user's itinerary.
- [ ] Trip Pass, Pro monthly, and Pro yearly use Stripe-hosted Checkout Sessions.
- [ ] No custom payment forms, embedded checkout, Payment Element, or card collection UI are added.
- [ ] Webhook grants Pro only after verified subscription/payment events.
- [ ] Webhook grants Trip Pass only after verified paid one-time checkout and ownership checks.
- [ ] Stripe Customers are created lazily, not on signup.
- [ ] Customer Portal opens from settings for billing management.
- [ ] Paid access is not granted from success pages alone.
- [ ] Free user cannot exceed 5 basic trips.
- [ ] Free user cannot exceed 3 days/trip.
- [ ] All users cannot exceed 12 activities/day.
- [ ] Free user cannot exceed 1 AI trip/month.
- [ ] Free user cannot exceed 3 smart AI edits/month.
- [ ] Free user cannot use collaborative editing.
- [ ] Free user cannot use full trip recreation.
- [ ] Trip Pass applies only to the purchased itinerary.
- [ ] Trip Pass allows 30 smart AI edits for that trip.
- [ ] Trip Pass allows 1 full trip recreation for that trip.
- [ ] Pro allows 10 AI trips/month.
- [ ] Pro allows 100 smart AI edits/month.
- [ ] Pro allows 5 full trip recreations/month.
- [ ] Account settings has a Subscription/Billing section.
- [ ] Settings shows current plan/status and period end where available.
- [ ] Settings shows upgrade and manage billing actions as appropriate.
- [ ] Settings uses Stripe Customer Portal for management.
- [ ] Settings does not confuse Trip Pass with account-wide Pro.
- [ ] Public/read-only sharing remains read-only.
- [ ] Collaboration still works when entitlement allows it.
- [ ] AI actions still work when entitlement allows it.
- [ ] Subscription cancellation/downgrade updates app state via webhook.

## Manual Verification Script

- [ ] Free flow: create trips until the 5-trip limit and confirm the next attempt is blocked with upgrade copy.
- [ ] Free flow: attempt to create a trip longer than 3 days and confirm it is blocked or routed to unlock/upgrade.
- [ ] Free flow: attempt to add more than 12 activities to a day and confirm server rejection plus clear UI state.
- [ ] Free flow: attempt premium collaboration and confirm server rejection plus upgrade prompt.
- [ ] Free flow: attempt full trip recreation and confirm server rejection plus upgrade prompt.
- [ ] Trip Pass flow: unlock one owned trip and confirm premium actions only on that itinerary.
- [ ] Trip Pass flow: confirm a different owned itinerary stays Free unless Pro is active.
- [ ] Pro flow: subscribe monthly and confirm account-wide premium actions.
- [ ] Pro flow: subscribe yearly and confirm account-wide premium actions.
- [ ] Billing portal opens from settings.
- [ ] Cancel subscription in Stripe Customer Portal and confirm webhook-updated app state.
- [ ] Simulate payment failed/past due and confirm conservative premium behavior.
- [ ] Confirm public shared itinerary remains read-only for non-owners.
- [ ] Confirm collaborator edit behavior is available only when owner/trip entitlement permits.

## Implementation Report Template

When the implementation is complete, report:

- What changed.
- Which files were touched.
- What migrations were added.
- Required env vars.
- Stripe webhook events handled.
- How Stripe-hosted Checkout is used.
- How Stripe Customer Portal is used.
- How lazy Stripe Customer creation works.
- How plan limits are represented.
- How 12 activities/day is enforced.
- How settings/subscription UI works.
- How Trip Pass is tied to an itinerary.
- How Pro is represented account-wide.
- Which checks were run.
- Any checks that could not be run.

