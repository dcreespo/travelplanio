# Simplified Existing-Itinerary Trip Pass Implementation Plan

## Goal

Simplify Trip Pass so it only unlocks an existing owned itinerary. Remove the pending/prepaid credit model, update AI usage limits, and align pricing, settings, dashboard, itinerary, paywall, checkout, webhook, and specs with the new model.

## Current Context

- Trip Pass currently supports `source=new_trip` pending purchases through `startPendingTripPassCheckoutAction`, nullable `trip_passes.itinerary_id`, pending status, and creation-flow attachment helpers.
- Usage currently separates `ai_trip_generation`, `smart_ai_edit`, and `full_trip_recreation`.
- Pricing/settings/spec copy still includes pending Trip Pass, smart AI edits, and full trip recreation wording.
- Landing Trip Pass currently points users into a create flow, which no longer matches the simplified model.

## Phase 1 - Confirm Scope And Remove Pending Flow Entry Points

- [ ] Inspect all current Trip Pass references with `rg "pending|Trip Pass ready|new_trip|startPendingTripPass|intent=trip-pass|full_trip_recreation|smart_ai_edit|smart AI"`.
- [ ] Remove the new-trip/pending checkout server action.
- [ ] Remove pending Trip Pass helper functions from the entitlement layer:
  - `getPendingTripPass`
  - `hasPendingTripPass`
  - `attachPendingTripPassToItinerary`
  - any pending-status lookup used only for prepaid credits
- [ ] Remove create-flow logic that treats `intent=trip-pass` as premium entitlement.
- [ ] Ensure `/new` and `/app?tab=create` never grant Trip Pass behavior from URL intent alone.
- [ ] Keep create-flow `intent` handling only where it is useful for explanatory copy or redirects, not entitlement.

## Phase 2 - Database And Migration Cleanup

- [ ] Inspect existing Supabase migrations and the current `trip_passes` shape before editing.
- [ ] Decide whether the pending Trip Pass migration is already part of the shared history:
  - If it is unshipped/unapplied in the repo, replace it with the simplified schema.
  - If it may already be applied anywhere, add a forward cleanup migration instead of rewriting history.
- [ ] Update `trip_passes` so real Trip Pass rows require `itinerary_id`.
- [ ] Remove or deprecate pending-credit-only indexes and constraints.
- [ ] Keep a safe active-pass uniqueness rule for one Trip Pass per itinerary, such as unique `user_id, itinerary_id`.
- [ ] Keep statuses needed for real purchases and operational safety:
  - `active`
  - `refunded`
  - `revoked`
- [ ] Remove `pending` status if it is only used for prepaid credits.
- [ ] Keep `purchase_source` only if useful for audit, constrained to `existing_itinerary`, or remove it if the codebase does not need it.
- [ ] Ensure `trip_passes.itinerary_id references itineraries(id) on delete cascade`, so deleting an itinerary deletes/loses its Trip Pass.
- [ ] Add migration comments or clear SQL ordering for any local pending rows:
  - Since the app is not in production, pending credit rows can be deleted during cleanup.
  - If the migration must be production-safe, convert unexpected pending rows to `revoked` or fail loudly with a clear comment before setting `itinerary_id not null`.

## Phase 3 - Plan Limits And Usage Model

- [ ] Update the central plan/limits module to represent the new public model:
  - Free unchanged.
  - Trip Pass: 1 existing premium trip, 21 days, 5 itinerary-scoped AI trip generations, 50 itinerary-scoped AI edits, collaboration enabled.
  - Pro: 20 premium trips, 21 days/trip, 10 account-level AI trip generations/month, 100 account-level AI edits/month, collaboration enabled account-wide.
  - Global: 12 activities/stops per day for all tiers.
- [ ] Replace user-facing and helper terminology from `smart_ai_edit` to `ai_edit`.
- [ ] Stop creating new `full_trip_recreation` usage events.
- [ ] Map full-trip regeneration to `ai_trip_generation`.
- [ ] Map scoped itinerary modifications to `ai_edit`, including:
  - title generation
  - day regeneration
  - day pace changes
  - activity replacement
  - activity shorter/more immersive
  - nearby alternative
  - other scoped AI modifications inside an existing itinerary
- [ ] Preserve historical safety for old rows:
  - Either migrate old `smart_ai_edit` rows to `ai_edit` and old `full_trip_recreation` rows to `ai_trip_generation`, or
  - keep old event types readable in summaries while excluding them from new writes.
- [ ] Remove `fullTripRecreations*` fields from plan limit checks and usage summary data.
- [ ] Rename limit fields to neutral names such as:
  - `aiEditsPerMonth`
  - `aiEditsForTrip`
  - `aiTripGenerationsPerMonth`
  - `aiTripGenerationsForTrip`
- [ ] Update `canGenerateAiTrip` to count full-trip regeneration and initial AI generation consistently.
- [ ] Replace `canUseSmartAiEdit` with `canUseAiEdit`.
- [ ] Remove `canUseFullTripRecreation` or make it a compatibility wrapper that delegates to AI trip generation checks during the transition.

## Phase 4 - Trip Pass Checkout And Webhook

- [ ] Keep only existing-itinerary Trip Pass checkout.
- [ ] Ensure Trip Pass checkout requires:
  - authenticated user
  - `itinerary_id`
  - itinerary ownership by that user
  - no active Pro requirement to buy
  - no existing active Trip Pass for the itinerary
- [ ] If the user has active Pro, return a sensible no-op/redirect instead of creating a Trip Pass checkout.
- [ ] Keep Stripe-hosted Checkout only, `mode=payment`, using `STRIPE_PRICE_TRIP_PASS`.
- [ ] Use metadata:
  - `type=trip_pass`
  - `source=existing_itinerary`
  - `user_id`
  - `itinerary_id`
- [ ] Remove webhook handling for `source=new_trip`.
- [ ] On verified `checkout.session.completed` for `type=trip_pass`:
  - require `payment_status=paid`
  - read `user_id` and `itinerary_id`
  - verify itinerary ownership
  - upsert active `trip_passes` row for that itinerary
  - store checkout session/payment intent
  - set `purchased_at` and `activated_at`
- [ ] Keep webhook processing idempotent.
- [ ] Preserve existing Pro subscription checkout/webhook behavior.

## Phase 5 - Landing And Trip Pass Explanation Page

- [ ] Change landing Trip Pass CTA away from checkout/create generation.
- [ ] Route Trip Pass CTA to `/trip-pass` or the chosen explanatory route.
- [ ] Build `/trip-pass` as an explanatory page:
  - Trip Pass unlocks premium features for one saved itinerary.
  - Create a trip first, then unlock it from the trip page, dashboard, or a premium limit modal.
  - It is not an account plan and not a prepaid credit.
- [ ] Add CTAs:
  - `Create a trip`
  - `View my trips` or `Choose a trip to unlock` when signed in and eligible trips exist
- [ ] Ensure the page never starts Trip Pass checkout without an `itinerary_id`.
- [ ] Preserve existing auth continuation behavior for create/view actions where the app already supports it.

## Phase 6 - Pricing, Settings, Dashboard, And Itinerary UI

- [ ] Update pricing cards:
  - Free: keep current Free limits.
  - Trip Pass:
    - Unlock 1 existing premium trip
    - Up to 21 days
    - 5 AI trip generations
    - 50 AI edits
    - Collaborative editing
  - Pro:
    - Up to 20 premium trips
    - Up to 21 days/trip
    - 10 AI trip generations/month
    - 100 AI edits/month
    - Collaborative editing
- [ ] Remove pricing-card copy for:
  - full trip recreation/recreations
  - read-only sharing if it is baseline
  - route optimization/map basics unless intentionally retained elsewhere
  - smart AI edits wording
- [ ] In settings billing:
  - remove pending Trip Pass and credit copy
  - explain that Pro is account-wide
  - explain that Trip Pass is itinerary-specific and bought from an owned saved trip
  - list only active itinerary-attached Trip Passes, with links if cleanly available
- [ ] In dashboard trip cards:
  - keep/add overflow action `Unlock with Trip Pass` for eligible owned trips
  - hide the action for Pro users
  - hide the action for already-unlocked Trip Pass trips
- [ ] On owned itinerary pages:
  - show `Unlock this trip` for Free/basic itineraries without Pro or Trip Pass
  - start existing-itinerary Trip Pass checkout from that button
  - show a subtle `Trip Pass active` state when unlocked
  - hide Trip Pass prompts for Pro users

## Phase 7 - Paywall Modal Behavior

- [ ] Audit premium limit/action triggers:
  - AI generation limit
  - AI edit limit
  - collaboration
  - day limit
  - trip limit
  - premium-only AI actions
- [ ] Ensure Free users see a contextual paywall modal when blocked.
- [ ] When an `itinerary_id` exists, show:
  - `Unlock this trip with Trip Pass`
  - `Go Pro`
  - `Continue without upgrading` or `Cancel`
- [ ] When no `itinerary_id` exists, do not show a Trip Pass checkout option.
- [ ] For no-itinerary contexts, show:
  - `Go Pro`
  - `Continue with Free` or `Cancel`
- [ ] Ensure `Continue without upgrading` closes the modal and does not run the blocked premium action.
- [ ] Keep the modal concise and aligned with the existing dark Travelplanio visual language.

## Phase 8 - Destination Locking For Trip Pass Itineraries

- [ ] Audit whether destination editing exists in owner itinerary UI, server actions, API routes, or AI replacement flows.
- [ ] Add a server-side guard to any destination update path:
  - if itinerary has active Trip Pass and user is not changing only non-destination details, reject the destination change
  - return a clear message: `Trip Pass is tied to this destination. Create a new trip for a different city.`
- [ ] Disable or hide destination editing controls for active Trip Pass itineraries if such controls exist.
- [ ] Verify full-trip regeneration keeps the current itinerary destination and consumes `ai_trip_generation`.
- [ ] Leave Pro destination behavior unchanged unless existing app rules already restrict it.

## Phase 9 - Specs And Documentation

- [ ] Update relevant specs:
  - `specs/travelplanio-product-scope.md`
  - `specs/itinerary-planning.md`
  - `specs/accounts-data-sharing.md`
  - `specs/application-architecture.md`
- [ ] Remove spec references to:
  - pending Trip Passes
  - Trip Pass credits
  - Trip Pass ready/next itinerary unlock
  - full trip recreation as a separate public feature
  - smart AI edits wording where user-facing
- [ ] Add spec language for:
  - Trip Pass existing-itinerary-only purchase
  - direct itinerary attachment after webhook
  - updated Trip Pass AI generation/edit limits
  - Pro account-wide AI generation/edit limits
  - full-trip regeneration consuming AI trip generation
  - destination locking for Trip Pass itineraries
  - paywall behavior with no Trip Pass option when no itinerary exists
- [ ] Update `specs/index.md` only if new spec files are added.

## Phase 10 - Verification

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Run relevant tests if the repo has focused tests for billing, usage, or itinerary actions.
- [ ] Manual verification:
  - Landing Trip Pass CTA opens the explanation page, not checkout.
  - Trip Pass checkout cannot start without an itinerary id.
  - Trip Pass checkout succeeds only for an owned itinerary.
  - Webhook activates Trip Pass for that itinerary only.
  - Deleted Trip Pass itinerary removes/loses the unlock.
  - Active Trip Pass cannot change destination.
  - Full-trip regeneration consumes AI trip generation.
  - Scoped AI changes consume AI edits.
  - Trip Pass allows 5 AI trip generations and 50 AI edits for its itinerary.
  - Pro allows 10 AI trip generations/month and 100 AI edits/month.
  - Free limits remain unchanged.
  - Paywall modal offers Trip Pass only when an itinerary exists.
  - Continue/cancel does not run premium actions.
  - Dashboard unlock action appears only for eligible owned trips.
  - Settings shows no pending passes or credit wording.

## Completion Report Checklist

- [ ] What changed.
- [ ] What pending/credit Trip Pass logic was removed.
- [ ] What migrations were added or changed.
- [ ] How Trip Pass checkout now works.
- [ ] How AI generation/edit usage is counted.
- [ ] How the paywall modal behaves.
- [ ] What settings/pricing copy changed.
- [ ] Which verification commands were run.
